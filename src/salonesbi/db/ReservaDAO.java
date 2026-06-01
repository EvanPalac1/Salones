package salonesbi.db;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import salonesbi.Reserva;
import salonesbi.Salon;
import salonesbi.Usuario;

public class ReservaDAO {
    private final Database database;
    private final UsuarioDAO usuarioDAO;
    private final SalonDAO salonDAO;

    public ReservaDAO(Database database) {
        this.database = database;
        this.usuarioDAO = new UsuarioDAO(database);
        this.salonDAO = new SalonDAO(database);
    }

    public long registrarReserva(Usuario usuario, Salon salon, String horaInicio, String horaFin) throws SQLException {
        Usuario usuarioPersistido = usuarioDAO.findByIdentificacion(usuario.getIdentificacion());
        if (usuarioPersistido == null) {
            usuarioDAO.save(usuario);
        }

        Salon salonPersistido = salonDAO.findByCodigo(salon.getCodigo());
        if (salonPersistido == null) {
            salonDAO.save(salon);
        }

        if (tieneConflictoHorario(salon.getCodigo(), horaInicio, horaFin)) {
            return -1L;
        }

        String sql = "INSERT INTO reserva (usuario_id, salon_id, hora_inicio, hora_fin, estado) "
                + "SELECT u.id, s.id, ?, ?, ? FROM usuario u, salon s WHERE u.identificacion = ? AND s.codigo = ?";
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            statement.setString(1, horaInicio);
            statement.setString(2, horaFin);
            statement.setString(3, "Confirmada");
            statement.setString(4, usuario.getIdentificacion());
            statement.setString(5, salon.getCodigo());
            statement.executeUpdate();
            try (ResultSet generatedKeys = statement.getGeneratedKeys()) {
                if (generatedKeys.next()) {
                    return generatedKeys.getLong(1);
                }
            }
        }
        return -1L;
    }

    public boolean completarReserva(long reservaId) throws SQLException {
        String sql = "UPDATE reserva SET estado = ?, fecha_cierre = CURRENT_TIMESTAMP WHERE id = ? AND estado <> ?";
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql)) {
            statement.setString(1, "Completada");
            statement.setLong(2, reservaId);
            statement.setString(3, "Cancelada");
            return statement.executeUpdate() > 0;
        }
    }

    public boolean cancelarReserva(long reservaId) throws SQLException {
        String sql = "UPDATE reserva SET estado = ?, fecha_cierre = CURRENT_TIMESTAMP WHERE id = ? AND estado <> ?";
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql)) {
            statement.setString(1, "Cancelada");
            statement.setLong(2, reservaId);
            statement.setString(3, "Completada");
            return statement.executeUpdate() > 0;
        }
    }

    public List<Reserva> findAll() throws SQLException {
        String sql = "SELECT r.estado, r.hora_inicio, r.hora_fin, u.nombre, u.identificacion, s.nombre AS salon_nombre, s.ubicacion, s.codigo, s.capacidad, s.disponible "
                + "FROM reserva r "
            + "JOIN usuario u ON r.usuario_id = u.id "
                + "JOIN salon s ON r.salon_id = s.id "
                + "ORDER BY r.id DESC";

        List<Reserva> reservas = new ArrayList<>();
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql);
                ResultSet resultSet = statement.executeQuery()) {
            while (resultSet.next()) {
                Usuario usuario = new Usuario(
                        resultSet.getString("nombre"),
                        resultSet.getString("identificacion"));
                Salon salon = new Salon(
                        resultSet.getString("salon_nombre"),
                        resultSet.getString("ubicacion"),
                        resultSet.getString("codigo"),
                        resultSet.getInt("capacidad"),
                        resultSet.getBoolean("disponible"));
                reservas.add(new Reserva(
                        usuario,
                        salon,
                        resultSet.getString("hora_inicio"),
                        resultSet.getString("hora_fin"),
                        resultSet.getString("estado")));
            }
        }
        return reservas;
    }

    public List<String> findResumen() throws SQLException {
        String sql = "SELECT r.id, u.nombre AS usuario_nombre, s.nombre AS salon_nombre, r.hora_inicio, r.hora_fin, r.estado, r.fecha_creacion, r.fecha_cierre "
                + "FROM reserva r "
                + "JOIN usuario u ON r.usuario_id = u.id "
                + "JOIN salon s ON r.salon_id = s.id "
                + "ORDER BY r.id DESC";

        List<String> resumen = new ArrayList<>();
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql);
                ResultSet resultSet = statement.executeQuery()) {
            while (resultSet.next()) {
                Timestamp fechaCreacion = resultSet.getTimestamp("fecha_creacion");
                Timestamp fechaCierre = resultSet.getTimestamp("fecha_cierre");
                resumen.add(resultSet.getLong("id") + " | "
                        + resultSet.getString("usuario_nombre") + " | "
                        + resultSet.getString("salon_nombre") + " | "
                        + resultSet.getString("hora_inicio") + " -> " + resultSet.getString("hora_fin") + " | "
                        + resultSet.getString("estado") + " | "
                        + fechaCreacion + " | "
                        + (fechaCierre != null ? fechaCierre.toString() : "Abierta"));
            }
        }
        return resumen;
    }

    private boolean tieneConflictoHorario(String codigoSalon, String horaInicio, String horaFin) throws SQLException {
        String sql = "SELECT COUNT(*) AS total "
                + "FROM reserva r "
                + "JOIN salon s ON r.salon_id = s.id "
                + "WHERE s.codigo = ? "
                + "AND r.estado = ? "
                + "AND datetime(r.hora_inicio) < datetime(?) "
                + "AND datetime(r.hora_fin) > datetime(?)";

        try (PreparedStatement statement = database.getConnection().prepareStatement(sql)) {
            statement.setString(1, codigoSalon);
            statement.setString(2, "Confirmada");
            statement.setString(3, horaFin);
            statement.setString(4, horaInicio);
            try (ResultSet resultSet = statement.executeQuery()) {
                return resultSet.next() && resultSet.getInt("total") > 0;
            }
        }
    }
}
