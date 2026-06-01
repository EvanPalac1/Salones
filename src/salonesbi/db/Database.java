package salonesbi.db;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;

public class Database {
    private static final String DRIVER_CLASS = "org.sqlite.JDBC";
    private static final String DATABASE_NAME = "salones_bi.db";

    private final Path databaseDirectory;
    private final Path databaseFile;
    private Connection connection;

    public Database() {
        this(defaultDatabaseDirectory());
    }

    public Database(Path databaseDirectory) {
        this.databaseDirectory = databaseDirectory;
        this.databaseFile = databaseDirectory.resolve(DATABASE_NAME);
    }

    public synchronized Connection connect() throws SQLException {
        if (connection != null && !connection.isClosed()) {
            return connection;
        }

        try {
            Files.createDirectories(databaseDirectory);
        } catch (IOException exception) {
            throw new SQLException("No se pudo crear la carpeta de la base de datos.", exception);
        }

        try {
            Class.forName(DRIVER_CLASS);
        } catch (ClassNotFoundException exception) {
            throw new SQLException("No se encontró el driver de SQLite. Agrega sqlite-jdbc al proyecto (ejemplo: sqlite-jdbc-<version>.jar en la carpeta lib).", exception);
        }

        String jdbcUrl = "jdbc:sqlite:" + databaseFile.toAbsolutePath().toString().replace('\\', '/');
        connection = DriverManager.getConnection(jdbcUrl);

        // SQLite no activa claves foraneas por defecto.
        try (Statement pragma = connection.createStatement()) {
            pragma.execute("PRAGMA foreign_keys = ON");
        }
        initializeSchema();
        return connection;
    }

    public synchronized Connection getConnection() throws SQLException {
        return connect();
    }

    public synchronized void disconnect() throws SQLException {
        if (connection != null && !connection.isClosed()) {
            connection.close();
        }
        connection = null;
    }

    public Path getDatabaseDirectory() {
        return databaseDirectory;
    }

    public Path getDatabaseFile() {
        return databaseFile;
    }

    private void initializeSchema() throws SQLException {
        try (Statement statement = connection.createStatement()) {
            // Tablas base del sistema.
            statement.execute("CREATE TABLE IF NOT EXISTS usuario ("
                + "id INTEGER PRIMARY KEY AUTOINCREMENT, "
                + "nombre TEXT NOT NULL, "
                + "identificacion TEXT NOT NULL UNIQUE"
                + ")");

            statement.execute("CREATE TABLE IF NOT EXISTS salon ("
                + "id INTEGER PRIMARY KEY AUTOINCREMENT, "
                + "nombre TEXT NOT NULL, "
                + "ubicacion TEXT NOT NULL, "
                + "codigo TEXT NOT NULL UNIQUE, "
                + "capacidad INTEGER NOT NULL DEFAULT 1, "
                + "disponible INTEGER NOT NULL DEFAULT 1"
                + ")");

            statement.execute("CREATE TABLE IF NOT EXISTS reserva ("
                + "id INTEGER PRIMARY KEY AUTOINCREMENT, "
                + "usuario_id INTEGER NOT NULL, "
                + "salon_id INTEGER NOT NULL, "
                + "hora_inicio DATETIME NOT NULL, "
                + "hora_fin DATETIME NOT NULL, "
                + "estado TEXT NOT NULL, "
                + "fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "
                + "fecha_cierre DATETIME NULL, "
                + "FOREIGN KEY (usuario_id) REFERENCES usuario(id), "
                + "FOREIGN KEY (salon_id) REFERENCES salon(id)"
                + ")");

            statement.execute("CREATE INDEX IF NOT EXISTS idx_reserva_salon_horario ON reserva(salon_id, hora_inicio, hora_fin)");
        }
    }

    private static Path defaultDatabaseDirectory() {
        String userDir = System.getProperty("user.dir");
        return Paths.get(userDir, "data");
    }
}

