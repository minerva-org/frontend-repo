import type{ Periodo, PeriodoRequest } from '../types/PeriodoTypes.ts';
import { apiClient } from './ApiClient.ts';

export async function obtenerPeriodos(): Promise<Periodo[]> {
    const response = await apiClient.get<Periodo[]>('/api/periodo');
    return response.data;
}

export async function crearPeriodo(periodo: PeriodoRequest): Promise<Periodo> {
    const response = await apiClient.post<Periodo>('/api/periodo', periodo);
    return response.data;
}