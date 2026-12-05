import type{ Periodo, PeriodoActual, PeriodoFechas, PeriodoRequest } from '../types/PeriodoTypes.ts';
import { apiClient } from './ApiClient.ts';

export async function obtenerPeriodos(): Promise<Periodo[]> {
    const response = await apiClient.get<Periodo[]>('/api/periodo');
    return response.data;
}

export async function crearPeriodo(periodo: PeriodoRequest): Promise<Periodo> {
    const response = await apiClient.post<Periodo>('/api/periodo', periodo);
    return response.data;
}

export async function obtenerPeriodoActual(): Promise<PeriodoActual> {
    const response = await apiClient.get<PeriodoActual>('/api/config/periodo-actual');
    return response.data;
}

export async function activarPeriodo(id:string): Promise<PeriodoActual> {
    const response = await apiClient.put<PeriodoActual>(`/api/config/activar-periodo/${id}`);
    return response.data;
}

export async function desactivarPeriodo(): Promise<PeriodoActual> {
    const response = await apiClient.patch<PeriodoActual>(`/api/config/desactivar-periodo`,);
    return response.data;
}

export async function actualizarPeriodo(id: string, fechas: PeriodoFechas): Promise<Periodo> {
    const response = await apiClient.put<Periodo>(`/api/periodo/${id}/fechas`, fechas);
    return response.data;
}

export async function eliminarPeriodo(id: string): Promise<void> {
    await apiClient.delete(`/api/periodo/${id}`);
}