package salonesbi.db;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import salonesbi.Usuario;

public class UsuarioDAO {
    private final Database database;

    public UsuarioDAO(Database database) {
        this.database = database;
    }

    public long save(Usuario usuario) throws SQLException {
        String sql = "INSERT INTO usuario (nombre, identificacion) VALUES (?, ?)";
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            statement.setString(1, usuario.getNombre());
            statement.setString(2, usuario.getIdentificacion());
            statement.executeUpdate();
            try (ResultSet generatedKeys = statement.getGeneratedKeys()) {
                if (generatedKeys.next()) {
                    return generatedKeys.getLong(1);
                }
            }
        }
        return -1L;
    }

    public List<Usuario> findAll() throws SQLException {
        String sql = "SELECT nombre, identificacion FROM usuario ORDER BY nombre";
        List<Usuario> usuarios = new ArrayList<>();
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql);
                ResultSet resultSet = statement.executeQuery()) {
            while (resultSet.next()) {
                usuarios.add(new Usuario(
                        resultSet.getString("nombre"),
                        resultSet.getString("identificacion")));
            }
        }
        return usuarios;
    }

    public Usuario findByIdentificacion(String identificacion) throws SQLException {
        String sql = "SELECT nombre, identificacion FROM usuario WHERE identificacion = ?";
        try (PreparedStatement statement = database.getConnection().prepareStatement(sql)) {
            statement.setString(1, identificacion);
            try (ResultSet resultSet = statement.executeQuery()) {
                if (resultSet.next()) {
                    return new Usuario(
                            resultSet.getString("nombre"),
                            resultSet.getString("identificacion"));
                }
            }
        }
        return null;
    }
}
