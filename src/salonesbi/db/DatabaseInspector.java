package salonesbi.db;

import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import salonesbi.Reserva;
import salonesbi.Salon;
import salonesbi.Usuario;

public final class DatabaseInspector {
    private DatabaseInspector() {
    }

    public static void printReport() {
        // Abre la base y arma un reporte rapido para consola.
        Database database = new Database();
        UsuarioDAO usuarioDAO = new UsuarioDAO(database);
        SalonDAO salonDAO = new SalonDAO(database);
        ReservaDAO reservaDAO = new ReservaDAO(database);

        try {
            database.getConnection();

            System.out.println("\n=== INSPECTOR DE BASE DE DATOS ===");
            System.out.println("Archivo: " + database.getDatabaseFile().toAbsolutePath());
            System.out.println("Directorio: " + database.getDatabaseDirectory().toAbsolutePath());

            printTables(database);

            List<Usuario> usuarios = usuarioDAO.findAll();
            List<Salon> salones = salonDAO.findAll();
            List<Reserva> reservas = reservaDAO.findAll();

            System.out.println("\nConteo interno");
            System.out.println("Usuarios: " + usuarios.size());
            System.out.println("Salones: " + salones.size());
            System.out.println("Reservas: " + reservas.size());

            System.out.println("\nPrimeros registros");
            printUsuarios(usuarios);
            printSalones(salones);
            printReservas(reservaDAO.findResumen());
        } catch (SQLException exception) {
            System.out.println("No se pudo inspeccionar la base de datos: " + exception.getMessage());
        } finally {
            try {
                database.disconnect();
            } catch (SQLException exception) {
                System.out.println("No se pudo cerrar la base de datos: " + exception.getMessage());
            }
        }
    }

    private static void printTables(Database database) throws SQLException {
        System.out.println("\nTablas detectadas");
        DatabaseMetaData metadata = database.getConnection().getMetaData();
        try (ResultSet resultSet = metadata.getTables(null, null, null, new String[] {"TABLE"})) {
            while (resultSet.next()) {
                String tableName = resultSet.getString("TABLE_NAME");
                // Se ignoran tablas internas del motor para no ensuciar la salida.
                if (tableName != null && !tableName.toLowerCase().startsWith("information_schema")) {
                    System.out.println("- " + tableName);
                }
            }
        }
    }

    private static void printUsuarios(List<Usuario> usuarios) {
        if (usuarios.isEmpty()) {
            System.out.println("- Sin usuarios registrados");
            return;
        }

        for (Usuario usuario : usuarios) {
            System.out.println("- " + usuario.getNombre() + " | " + usuario.getIdentificacion());
        }
    }

    private static void printSalones(List<Salon> salones) {
        if (salones.isEmpty()) {
            System.out.println("- Sin salones registrados");
            return;
        }

        for (Salon salon : salones) {
            System.out.println("- " + salon.getNombre() + " | " + salon.getUbicacion() + " | " + salon.getCodigo() + " | Capacidad: " + salon.getCapacidad());
        }
    }

    private static void printReservas(List<String> resumenReservas) {
        if (resumenReservas.isEmpty()) {
            System.out.println("- Sin reservas registradas");
            return;
        }

        for (String resumen : resumenReservas) {
            System.out.println("- " + resumen);
        }
    }
}