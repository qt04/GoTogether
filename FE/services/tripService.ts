import { CreateTripRequest, CreateTripResponse, TripsListResponse, TripDetailsResponse, EndTripResponse, TripStatisticsResponse } from '../types/trip.type';
import { apiClient } from './api/apiClient';

export class TripService {
  static async createTrip(tripData: CreateTripRequest, image?: { uri: string; name: string; type: string }): Promise<CreateTripResponse> {
    try {
      let response;
      
      if (image) {
        const formData = new FormData();
        formData.append('name', tripData.name);
        if (tripData.description) formData.append('description', tripData.description);
        formData.append('start_date', tripData.start_date);
        formData.append('end_date', tripData.end_date);
        formData.append('location', tripData.location);
        if (tripData.budget) formData.append('budget', tripData.budget.toString());
        
        // Append image file - React Native FormData format
        (formData as any).append('image', {
          uri: image.uri,
          name: image.name,
          type: image.type
        });
        
        response = await apiClient.post<CreateTripResponse>('/trips', formData);
      } else {
        response = await apiClient.post<CreateTripResponse>('/trips', tripData);
      }
      
      return response.data as CreateTripResponse;
    } catch (error) {
      //console.error('Create trip failed:', error);
      throw error;
    }
  }

  static async getAllTrips(): Promise<TripsListResponse> {
    try {
      const response = await apiClient.get<TripsListResponse>('/trips');
      
      // Kiểm tra format response
      if (response.data && typeof response.data === 'object') {
        if (Array.isArray(response.data)) {
          return { data: response.data, message: 'Success', statusCode: 200, status: 'success' };
        } else if (response.data.data && Array.isArray(response.data.data)) {
          return response.data as TripsListResponse;
        }
      }
      
      return response.data as TripsListResponse;
    } catch (error) {
      //console.error('Get all trips failed:', error);
      throw error;
    }
  }

  static async getUserTrips(): Promise<TripsListResponse> {
    try {
      const response = await apiClient.get<TripsListResponse>('/trips');
      return response.data as TripsListResponse;
    } catch (error) {
      //console.error('Get user trips failed:', error);
      throw error;
    }
  }

  static async getTripDetails(tripId: string): Promise<TripDetailsResponse> {
    try {
      const response = await apiClient.get<TripDetailsResponse>(`/trips/${tripId}`);
      return response.data as TripDetailsResponse;
    } catch (error) {
      //console.error('Get trip details failed:', error);
      throw error;
    }
  }

  static async updateTrip(tripId: string, updateData: Partial<CreateTripRequest>, image?: { uri: string; name: string; type: string }): Promise<CreateTripResponse> {
    try {
      let response;
      
      if (image) {
        const formData = new FormData();
        if (updateData.name) formData.append('name', updateData.name);
        if (updateData.description) formData.append('description', updateData.description);
        if (updateData.start_date) formData.append('start_date', updateData.start_date);
        if (updateData.end_date) formData.append('end_date', updateData.end_date);
        if (updateData.location) formData.append('location', updateData.location);
        if (updateData.budget) formData.append('budget', updateData.budget.toString());
        
        // Append image file - React Native FormData format
        (formData as any).append('image', {
          uri: image.uri,
          name: image.name,
          type: image.type
        });
        
        response = await apiClient.patch<CreateTripResponse>(`/trips/${tripId}`, formData);
      } else {
        response = await apiClient.patch<CreateTripResponse>(`/trips/${tripId}`, updateData);
      }
      
      return response.data as CreateTripResponse;
    } catch (error) {
      //console.error('Update trip failed:', error);
      throw error;
    }
  }

  static async deleteTrip(tripId: string): Promise<void> {
    try {
      await apiClient.delete(`/trips/${tripId}`);
    } catch (error) {
      //console.error('Delete trip failed:', error);
      throw error;
    }
  }

  // Invite member to trip (creator only)
  static async inviteMember(tripId: string, email: string): Promise<void> {
    try {
      await apiClient.post(`/trips/${tripId}/invite`, { email });
    } catch (error) {
      console.error('Error inviting member:', error);
      throw error;
    }
  }

  // Get pending invitations
  static async getPendingInvitations(): Promise<any> {
    try {
      const response = await apiClient.get('/trips/invitations/pending');
      return response.data;
    } catch (error) {
      console.error('Error fetching pending invitations:', error);
      throw error;
    }
  }

  // Accept invitation
  static async acceptInvitation(tripId: string): Promise<void> {
    try {
      await apiClient.post(`/trips/${tripId}/accept`);
    } catch (error) {
      console.error('Error accepting invitation:', error);
      throw error;
    }
  }

  // Decline invitation
  static async declineInvitation(tripId: string): Promise<void> {
    try {
      await apiClient.post(`/trips/${tripId}/decline`);
    } catch (error) {
      console.error('Error declining invitation:', error);
      throw error;
    }
  }

  // End trip - marks trip as completed
  static async endTrip(tripId: string): Promise<EndTripResponse> {
    try {
      const response = await apiClient.post<EndTripResponse>(`/trips/${tripId}/end`);
      return response.data as EndTripResponse;
    } catch (error) {
      console.error('Error ending trip:', error);
      throw error;
    }
  }

  // Get trip statistics - get final statistics for completed/cancelled trip
  static async getTripStatistics(tripId: string): Promise<TripStatisticsResponse> {
    try {
      const response = await apiClient.get<TripStatisticsResponse>(`/trips/${tripId}/statistics`);
      return response.data as TripStatisticsResponse;
    } catch (error) {
      console.error('Error getting trip statistics:', error);
      throw error;
    }
  }
}