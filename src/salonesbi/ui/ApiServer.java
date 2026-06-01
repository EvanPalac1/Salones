package salonesbi.ui;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import salonesbi.Salon;
import salonesbi.Usuario;
import salonesbi.db.Database;
import salonesbi.db.ReservaDAO;
import salonesbi.db.SalonDAO;
import salonesbi.db.UsuarioDAO;

public class ApiServer {

    private final Database database;
    private final UsuarioDAO usuarioDAO;
    private final SalonDAO salonDAO;
    private final ReservaDAO reservaDAO;

    public ApiServer(int port) throws IOException {
        this.database = new Database();
        this.usuarioDAO = new UsuarioDAO(database);
        this.salonDAO = new SalonDAO(database);
        this.reservaDAO = new ReservaDAO(database);

        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api/usuarios", new UsuariosHandler());
        server.createContext("/api/salones", new SalonesHandler());
        server.createContext("/api/reservas", new ReservasHandler());
        // Compatibilidad temporal con frontend legado.
        server.createContext("/api/libros", new SalonesHandler());
        server.createContext("/api/prestamos", new ReservasHandler());
        server.setExecutor(null);
        server.start();

        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            try {
                database.disconnect();
            } catch (SQLException ex) {
                // ignore
            }
        }));

        System.out.println("API server started on port " + port);
    }

    private class UsuariosHandler implements HttpHandler {

        @Override
        public void handle(HttpExchange exchange) throws IOException {
            try {
                String method = exchange.getRequestMethod();
                if ("GET".equalsIgnoreCase(method)) {
                    // El cliente solo necesita un listado simple de usuarios.
                    List<Usuario> usuarios = usuarioDAO.findAll();
                    String json = usuarios.stream()
                            .map(u -> "{\"nombre\":\"" + escape(u.getNombre()) + "\",\"identificacion\":\"" + escape(u.getIdentificacion()) + "\"}")
                            .collect(Collectors.joining(",", "[", "]"));
                    sendJson(exchange, 200, json);
                    return;
                }

                if ("POST".equalsIgnoreCase(method)) {
                    String body = readRequestBody(exchange.getRequestBody());
                    Map<String, String> params = parseForm(body);
                    String nombre = params.getOrDefault("nombre", "");
                    String identificacion = params.getOrDefault("identificacion", "");
                    if (identificacion.isEmpty()) {
                        sendJson(exchange, 400, "{\"error\":\"identificacion requerida\"}");
                        return;
                    }
                    long id = usuarioDAO.save(new Usuario(nombre, identificacion));
                    sendJson(exchange, 201, "{\"id\":" + id + "}");
                    return;
                }

                sendJson(exchange, 405, "{\"error\":\"Método no permitido\"}");
            } catch (SQLException ex) {
                sendJson(exchange, 500, "{\"error\":\"" + escape(ex.getMessage()) + "\"}");
            }
        }
    }

    private class SalonesHandler implements HttpHandler {

        @Override
        public void handle(HttpExchange exchange) throws IOException {
            try {
                String method = exchange.getRequestMethod();
                if ("GET".equalsIgnoreCase(method)) {
                    List<Salon> salones = salonDAO.findAll();
                    String json = salones.stream()
                        .map(s -> "{\"nombre\":\"" + escape(s.getNombre()) + "\",\"ubicacion\":\"" + escape(s.getUbicacion()) + "\",\"codigo\":\"" + escape(s.getCodigo()) + "\",\"capacidad\":" + s.getCapacidad() + ",\"disponible\":" + (s.isDisponible() ? "true" : "false") + "}")
                            .collect(Collectors.joining(",", "[", "]"));
                    sendJson(exchange, 200, json);
                    return;
                }

                if ("POST".equalsIgnoreCase(method)) {
                    String body = readRequestBody(exchange.getRequestBody());
                    Map<String, String> params = parseForm(body);
                    String nombre = params.getOrDefault("nombre", params.getOrDefault("titulo", ""));
                    String ubicacion = params.getOrDefault("ubicacion", params.getOrDefault("autor", ""));
                    String codigo = params.getOrDefault("codigo", "");
                    int capacidad = parseEntero(params.getOrDefault("capacidad", "12"));
                    if (codigo.isEmpty()) {
                        sendJson(exchange, 400, "{\"error\":\"codigo requerido\"}");
                        return;
                    }
                    if (capacidad <= 0) {
                        sendJson(exchange, 400, "{\"error\":\"capacidad requerida\"}");
                        return;
                    }
                    long id = salonDAO.save(new Salon(nombre, ubicacion, codigo, capacidad));
                    sendJson(exchange, 201, "{\"id\":" + id + "}");
                    return;
                }

                sendJson(exchange, 405, "{\"error\":\"Método no permitido\"}");
            } catch (SQLException ex) {
                sendJson(exchange, 500, "{\"error\":\"" + escape(ex.getMessage()) + "\"}");
            }
        }
    }

    private class ReservasHandler implements HttpHandler {

        @Override
        public void handle(HttpExchange exchange) throws IOException {
            try {
                String method = exchange.getRequestMethod();
                if ("GET".equalsIgnoreCase(method)) {
                    List<String> resumen = reservaDAO.findResumen();
                    String json = resumen.stream()
                            .map(s -> "\"" + escape(s) + "\"")
                            .collect(Collectors.joining(",", "[", "]"));
                    sendJson(exchange, 200, json);
                    return;
                }

                if ("POST".equalsIgnoreCase(method)) {
                    String body = readRequestBody(exchange.getRequestBody());
                    Map<String, String> params = parseForm(body);
                    if (params.containsKey("completar_id")) {
                        long id = Long.parseLong(params.get("completar_id"));
                        boolean ok = reservaDAO.completarReserva(id);
                        sendJson(exchange, ok ? 200 : 404, "{\"ok\":" + ok + "}");
                        return;
                    }

                    if (params.containsKey("cancelar_id")) {
                        long id = Long.parseLong(params.get("cancelar_id"));
                        boolean ok = reservaDAO.cancelarReserva(id);
                        sendJson(exchange, ok ? 200 : 404, "{\"ok\":" + ok + "}");
                        return;
                    }

                    if (params.containsKey("devolver_id")) {
                        long id = Long.parseLong(params.get("devolver_id"));
                        boolean ok = reservaDAO.completarReserva(id);
                        sendJson(exchange, ok ? 200 : 404, "{\"ok\":" + ok + "}");
                        return;
                    }

                    String identificacion = params.getOrDefault("identificacion", "");
                    String codigo = params.getOrDefault("codigo", "");
                    String horaInicio = params.getOrDefault("hora_inicio", "");
                    String horaFin = params.getOrDefault("hora_fin", "");

                    if (horaInicio.isEmpty() || horaFin.isEmpty()) {
                        String fechaBase = java.time.LocalDate.now().toString();
                        horaInicio = fechaBase + " 08:00";
                        horaFin = fechaBase + " 09:00";
                    }

                    if (identificacion.isEmpty() || codigo.isEmpty() || horaInicio.isEmpty() || horaFin.isEmpty()) {
                        sendJson(exchange, 400, "{\"error\":\"identificacion, codigo, hora_inicio y hora_fin requeridos\"}");
                        return;
                    }
                    long id = reservaDAO.registrarReserva(new Usuario("", identificacion), new Salon("", "", codigo, 1), horaInicio, horaFin);
                    if (id > 0) {
                        sendJson(exchange, 201, "{\"id\":" + id + "}");
                    } else {
                        sendJson(exchange, 409, "{\"error\":\"conflicto de horario o salón no disponible\"}");
                    }
                    return;
                }

                sendJson(exchange, 405, "{\"error\":\"Método no permitido\"}");
            } catch (SQLException ex) {
                sendJson(exchange, 500, "{\"error\":\"" + escape(ex.getMessage()) + "\"}");
            }
        }
    }

    private static String readRequestBody(InputStream is) throws IOException {
        byte[] bytes = is.readAllBytes();
        return new String(bytes, StandardCharsets.UTF_8);
    }

    private static Map<String, String> parseForm(String body) {
        Map<String, String> map = new HashMap<>();
        if (body == null || body.isEmpty()) return map;
        String[] pairs = body.split("&");
        for (String p : pairs) {
            int idx = p.indexOf('=');
            try {
                if (idx > 0) {
                    String k = URLDecoder.decode(p.substring(0, idx), StandardCharsets.UTF_8.name());
                    String v = URLDecoder.decode(p.substring(idx + 1), StandardCharsets.UTF_8.name());
                    map.put(k, v);
                }
            } catch (Exception ex) {
                // ignore
            }
        }
        return map;
    }

    private static int parseEntero(String valor) {
        try {
            return Integer.parseInt(valor);
        } catch (NumberFormatException exception) {
            return -1;
        }
    }

    private static void sendJson(HttpExchange exchange, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static String escape(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("\r", "\\r");
    }

    public static void main(String[] args) throws Exception {
        int port = 8080;
        if (args != null && args.length > 0) {
            try { port = Integer.parseInt(args[0]); } catch (NumberFormatException ex) { }
        }
        new ApiServer(port);
    }
}
