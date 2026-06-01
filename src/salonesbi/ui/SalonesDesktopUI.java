package salonesbi.ui;

import java.awt.*;
import java.util.ArrayList;
import javax.swing.*;
import salonesbi.Reserva;
import salonesbi.Salon;
import salonesbi.Usuario;

public class SalonesDesktopUI {
    public static void start(ArrayList<Usuario> usuarios, ArrayList<Salon> salones, ArrayList<Reserva> reservas) {
        // La ventana se crea en el hilo correcto de Swing.
        SwingUtilities.invokeLater(() -> {
            JFrame frame = new JFrame("SalonesBI - Vista de escritorio");
            frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
            frame.setSize(700, 480);
            JTextArea ta = new JTextArea();
            ta.setEditable(false);
                // Solo muestra un resumen simple del estado actual.
                ta.setText("""
                    Vista de escritorio

                    Usuarios: %d
                    Salones: %d
                    Reservas: %d

                    Interfaz de escritorio informativa.
                    """.formatted(usuarios.size(), salones.size(), reservas.size()));
            frame.add(new JScrollPane(ta), BorderLayout.CENTER);
            frame.setLocationRelativeTo(null);
            frame.setVisible(true);
        });
    }
}
