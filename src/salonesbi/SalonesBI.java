package salonesbi;
import java.util.ArrayList;
import java.util.Scanner;
import salonesbi.db.DatabaseInspector;
import salonesbi.ui.SalonesDesktopUI;

public class SalonesBI {

    public static void main(String[] args) {
        ArrayList<Usuario> usuarios = new ArrayList<>();
        ArrayList<Salon> salones = new ArrayList<>();
        ArrayList<Reserva> reservas = new ArrayList<>();

        if (args != null) {
            for (String argumento : args) {
                if ("--ui".equals(argumento)) {
                    SalonesDesktopUI.start(usuarios, salones, reservas);
                    return;
                }

                if ("--db".equals(argumento)) {
                    DatabaseInspector.printReport();
                    return;
                }
            }
        }

        try (Scanner sc = new Scanner(System.in)) {
            int opcion;

            do {
                System.out.println("\n=== SISTEMA DE RESERVA DE SALONES ===");
                System.out.println("1. Registrar usuario");
                System.out.println("2. Registrar salón");
                System.out.println("3. Registrar reserva");
                System.out.println("4. Completar reserva");
                System.out.println("5. Ver reservas");
                System.out.println("6. Ver base de datos interna");
                System.out.println("0. Salir");
                System.out.print("Opción: ");
                opcion = sc.nextInt();
                sc.nextLine();

                switch (opcion) {
                    case 1 -> {
                        System.out.print("Nombre: ");
                        String nombre = sc.nextLine();
                        System.out.print("ID: ");
                        String id = sc.nextLine();

                        usuarios.add(new Usuario(nombre, id));
                        System.out.println("Usuario registrado.");
                    }
                    case 2 -> {
                        System.out.print("Nombre del salón: ");
                        String nombre = sc.nextLine();
                        System.out.print("Ubicación: ");
                        String ubicacion = sc.nextLine();
                        System.out.print("Código: ");
                        String codigo = sc.nextLine();
                        System.out.print("Capacidad: ");
                        int capacidad = sc.nextInt();
                        sc.nextLine();

                        salones.add(new Salon(nombre, ubicacion, codigo, capacidad));
                        System.out.println("Salón registrado.");
                    }
                    case 3 -> {
                        if (usuarios.isEmpty() || salones.isEmpty()) {
                            System.out.println("Debe haber usuarios y salones.");
                            break;
                        }

                        System.out.println("Seleccione usuario:");
                        for (int i = 0; i < usuarios.size(); i++) {
                            System.out.println(i + ". " + usuarios.get(i).getNombre());
                        }
                        int u = sc.nextInt();
                        sc.nextLine();

                        System.out.println("Seleccione salón:");
                        for (int i = 0; i < salones.size(); i++) {
                            System.out.println(i + ". " + salones.get(i).getNombre() + " (" + salones.get(i).getCodigo() + ")");
                        }
                        int s = sc.nextInt();
                        sc.nextLine();

                        System.out.print("Hora inicio (YYYY-MM-DD HH:MM): ");
                        String horaInicio = sc.nextLine();
                        System.out.print("Hora fin (YYYY-MM-DD HH:MM): ");
                        String horaFin = sc.nextLine();

                        Reserva reserva = new Reserva(usuarios.get(u), salones.get(s), horaInicio, horaFin);
                        reservas.add(reserva);

                        System.out.println("Reserva creada: " + reserva.getEstado());
                    }
                    case 4 -> {
                        if (reservas.isEmpty()) {
                            System.out.println("No hay reservas.");
                            break;
                        }

                        System.out.println("Seleccione reserva:");
                        for (int i = 0; i < reservas.size(); i++) {
                            System.out.println(i + ". " + reservas.get(i).getSalon().getNombre() + " - " + reservas.get(i).getEstado());
                        }
                        int r = sc.nextInt();
                        sc.nextLine();

                        reservas.get(r).completar();
                        System.out.println("Reserva completada.");
                    }
                    case 5 -> {
                        if (reservas.isEmpty()) {
                            System.out.println("No hay reservas.");
                        } else {
                            for (Reserva reserva : reservas) {
                                System.out.println("Usuario: " + reserva.getUsuario().getNombre());
                                System.out.println("Salón: " + reserva.getSalon().getNombre());
                                System.out.println("Inicio: " + reserva.getHoraInicio());
                                System.out.println("Fin: " + reserva.getHoraFin());
                                System.out.println("Estado: " + reserva.getEstado());
                                System.out.println("----------------------");
                            }
                        }
                    }
                    case 6 -> DatabaseInspector.printReport();
                    default -> {
                    }
                }

            } while (opcion != 0);
        }
    
    }
    
}
