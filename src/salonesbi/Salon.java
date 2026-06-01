package salonesbi;

public class Salon {
    private String nombre;
    private String ubicacion;
    private String codigo;
    private int capacidad;
    private boolean disponible;
 
    public Salon(String nombre, String ubicacion, String codigo, int capacidad) {
        this(nombre, ubicacion, codigo, capacidad, true);
    }

    public Salon(String nombre, String ubicacion, String codigo, int capacidad, boolean disponible) {
        this.nombre = nombre;
        this.ubicacion = ubicacion;
        this.codigo = codigo;
        this.capacidad = capacidad;
        this.disponible = disponible;
    }
 
    public String getNombre() {
        return nombre;
    }
 
    public String getUbicacion() {
        return ubicacion;
    }
 
    public String getCodigo() {
        return codigo;
    }

    public int getCapacidad() {
        return capacidad;
    }
 
    public boolean isDisponible() {
        return disponible;
    }
 
    public void reservar() {
        disponible = false;
    }
 
    public void liberar() {
        disponible = true;
    }
}
