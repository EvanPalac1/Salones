package salonesbi;

public class Reserva {
    private Usuario usuario;
    private Salon salon;
    private String horaInicio;
    private String horaFin;
    private String estado;
 
    public Reserva(Usuario usuario, Salon salon, String horaInicio, String horaFin) {
        this(usuario, salon, horaInicio, horaFin, "Confirmada");
    }

    public Reserva(Usuario usuario, Salon salon, String horaInicio, String horaFin, String estado) {
        this.usuario = usuario;
        this.salon = salon;
        this.horaInicio = horaInicio;
        this.horaFin = horaFin;
        this.estado = estado;
    }
 
    public void completar() {
        estado = "Completada";
    }

    public void cancelar() {
        estado = "Cancelada";
    }
 
    public String getEstado() {
        return estado;
    }
 
    public Usuario getUsuario() {
        return usuario;
    }
 
    public Salon getSalon() {
        return salon;
    }

    public String getHoraInicio() {
        return horaInicio;
    }

    public String getHoraFin() {
        return horaFin;
    }
}
