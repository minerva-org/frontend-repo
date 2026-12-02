export interface Periodo{
    id: string;
    descripcion: string;
    curso: string;
    fechaInicio: string;
    fechaFin: string;
    fechaCreacion: string;
}

export interface PeriodoRequest{
    descripcion: string;
    curso: string;
    fechaInicio: string;
    fechaFin: string;
}