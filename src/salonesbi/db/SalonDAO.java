package salonesbi.db;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import salonesbi.Salon;

public class SalonDAO {
    private final Database database;

    public SalonDAO(Database database) {
        this.database = database;
    }

    public long save(Salon salon) throws SQLException {
        String sql = "INSERT INTO salon (nombre, ubicacion, codigo, capacidad, disponible) VALUES (?, ?, ?, ?, ?)";
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            statement.setString(1, salon.getNombre());
            statement.setString(2, salon.getUbicacion());
            statement.setString(3, salon.getCodigo());
            statement.setInt(4, salon.getCapacidad());
            statement.setBoolean(5, salon.isDisponible());
            statement.executeUpdate();
            try (ResultSet generatedKeys = statement.getGeneratedKeys()) {
                if (generatedKeys.next()) {
                    return generatedKeys.getLong(1);
                }
            }
        }
        return -1L;
    }

    public List<Salon> findAll() throws SQLException {
        String sql = "SELECT nombre, ubicacion, codigo, capacidad, disponible FROM salon ORDER BY nombre";
        List<Salon> salones = new ArrayList<>();
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql);
                ResultSet resultSet = statement.executeQuery()) {
            while (resultSet.next()) {
                salones.add(new Salon(
                        resultSet.getString("nombre"),
                        resultSet.getString("ubicacion"),
                        resultSet.getString("codigo"),
                        resultSet.getInt("capacidad"),
                        resultSet.getBoolean("disponible")));
            }
        }
        return salones;
    }

    public Salon findByCodigo(String codigo) throws SQLException {
        String sql = "SELECT nombre, ubicacion, codigo, capacidad, disponible FROM salon WHERE codigo = ?";
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql)) {
            statement.setString(1, codigo);
            try (ResultSet resultSet = statement.executeQuery()) {
                if (resultSet.next()) {
                    return new Salon(
                            resultSet.getString("nombre"),
                            resultSet.getString("ubicacion"),
                            resultSet.getString("codigo"),
                            resultSet.getInt("capacidad"),
                            resultSet.getBoolean("disponible"));
                }
            }
        }
        return null;
    }

    public boolean updateDisponibilidad(String codigo, boolean disponible) throws SQLException {
        String sql = "UPDATE salon SET disponible = ? WHERE codigo = ?";
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql)) {
            statement.setBoolean(1, disponible);
            statement.setString(2, codigo);
            return statement.executeUpdate() > 0;
        }
    }
}
