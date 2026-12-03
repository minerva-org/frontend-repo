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

export interface PeriodoActual{
    id: string;
    valor: string;
    descripcion: string;
    fechaModificacion: string;
}

export interface PeriodoFechas{
    fechaInicio: string;
    fechaFin: string;
}