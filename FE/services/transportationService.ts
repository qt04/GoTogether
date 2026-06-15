import { apiClient } from './api/apiClient';
import { 
  Transportation, 
  CreateTransportationDto, 
  UpdateTransportationDto 
} from '../types/transportation.type';

export class TransportationService {
  /**
   * Create a new transportation
   * POST /api/transportations
   */
  static async createTransportation(data: CreateTransportationDto): Promise<Transportation> {
    try {
      const response = await apiClient.post<{data: Transportation}>('/transportations', data);
      return response.data.data;
    } catch (error) {
      console.error('Error creating transportation:', error);
      throw error;
    }
  }

  /**
   * Get all transportations user is participating in
   * GET /api/transportations/myTransportations
   */
  static async getMyTransportations(): Promise<Transportation[]> {
    try {
      const response = await apiClient.get<{data: Transportation[]}>('/transportations/myTransportations');
      return response.data.data;
    } catch (error) {
      console.error('Error fetching my transportations:', error);
      throw error;
    }
  }

  /**
   * Get transportations by trip ID
   * GET /api/transportations/myTrip/:tripId
   */
  static async getTransportationsByTrip(tripId: string): Promise<Transportation[]> {
    try {
      const response = await apiClient.get<{data: Transportation[]}>(`/transportations/myTrip/${tripId}`);
      return response.data.data;
    } catch (error) {
      console.error('Error fetching transportations by trip:', error);
      throw error;
    }
  }

  /**
   * Get transportation by ID
   * GET /api/transportations/:id
   */
  static async getTransportationById(id: string): Promise<Transportation> {
    try {
      const response = await apiClient.get<{data: Transportation}>(`/transportations/${id}`);
      return response.data.data;
    } catch (error) {
      console.error('Error fetching transportation:', error);
      throw error;
    }
  }

  /**
   * Update transportation (creator only)
   * PATCH /api/transportations/:id
   */
  static async updateTransportation(id: string, data: UpdateTransportationDto): Promise<Transportation> {
    try {
      const response = await apiClient.patch<{data: Transportation}>(`/transportations/${id}`, data);
      return response.data.data;
    } catch (error) {
      console.error('Error updating transportation:', error);
      throw error;
    }
  }

  /**
   * Delete transportation (creator only)
   * DELETE /api/transportations/:id
   */
  static async deleteTransportation(id: string): Promise<void> {
    try {
      await apiClient.delete(`/transportations/${id}`);
    } catch (error) {
      console.error('Error deleting transportation:', error);
      throw error;
    }
  }

  /**
   * Join transportation
   * POST /api/transportations/:id/join
   */
  static async joinTransportation(id: string): Promise<any> {
    try {
      const response = await apiClient.post<{data: any}>(`/transportations/${id}/join`);
      return response.data.data;
    } catch (error) {
      console.error('Error joining transportation:', error);
      throw error;
    }
  }

  /**
   * Leave transportation
   * POST /api/transportations/:id/leave
   */
  static async leaveTransportation(id: string): Promise<void> {
    try {
      await apiClient.post(`/transportations/${id}/leave`);
    } catch (error) {
      console.error('Error leaving transportation:', error);
      throw error;
    }
  }

  /**
   * Lock transportation (creator only)
   * POST /api/transportations/:id/lock
   */
  static async lockTransportation(id: string): Promise<Transportation> {
    try {
      const response = await apiClient.post<{data: Transportation}>(`/transportations/${id}/lock`);
      return response.data.data;
    } catch (error) {
      console.error('Error locking transportation:', error);
      throw error;
    }
  }
}
