import { apiClient } from './api/apiClient';

export interface CreateActivityRequest {
  tripId: string; // Changed from trip_id to match backend DTO
  name: string;
  description?: string;
  location?: string;
  start_time: string; // ISO datetime string
  end_time: string; // ISO datetime string
  cost?: number;
  currency?: string;
  enrolledUserIds?: string[]; // Array of user IDs to enroll
}

export interface Activity {
  id?: string; // Frontend uses id
  activityId?: string; // Backend may return activityId
  name: string;
  description?: string;
  location?: string;
  start_time: string;
  end_time: string;
  cost?: number;
  currency?: string;
  tripId: string; // Changed from trip_id to match backend
  creator_id: string;
  created_by?: string; // Backend returns created_by
  isLocked?: boolean; // Is activity locked
  lockedAt?: string; // When was it locked
  created_at: string;
  updated_at: string;
  participants?: Array<{ userId: string; joinedAt: string }>; // Activity members
}

export interface CreateActivityResponse {
  message: string;
  statusCode: number;
  status: string;
  data: Activity;
}

export interface ActivitiesListResponse {
  message: string;
  statusCode: number;
  status: string;
  data: Activity[];
}

export interface ActivityDetailsResponse {
  message: string;
  statusCode: number;
  status: string;
  data: Activity;
}

export class ActivityService {
  static async createActivity(activityData: CreateActivityRequest): Promise<CreateActivityResponse> {
    try {
      // console.log('Creating activity:', activityData);
      const response = await apiClient.post<CreateActivityResponse>('/activities', activityData);
      // console.log('Activity created successfully:', response.data);
      return response.data as CreateActivityResponse;
    } catch (error) {
      //console.error('Create activity failed:', error);
      throw error;
    }
  }

  static async getMyActivities(): Promise<ActivitiesListResponse> {
    try {
      const response = await apiClient.get<ActivitiesListResponse>('/activities/myActivities');
      return response.data as ActivitiesListResponse;
    } catch (error) {
      //console.error('Get my activities failed:', error);
      throw error;
    }
  }

  static async getActivitiesByTrip(tripId: string): Promise<ActivitiesListResponse> {
    try {
      const response = await apiClient.get<ActivitiesListResponse>(`/activities/myTrip/${tripId}`);
      return response.data as ActivitiesListResponse;
    } catch (error) {
      //console.error('Get activities by trip failed:', error);
      throw error;
    }
  }

  static async getActivityById(activityId: string): Promise<ActivityDetailsResponse> {
    try {
      const response = await apiClient.get<ActivityDetailsResponse>(`/activities/${activityId}`);
      return response.data as ActivityDetailsResponse;
    } catch (error) {
      //console.error('Get activity by ID failed:', error);
      throw error;
    }
  }

  static async updateActivity(activityId: string, updateData: Partial<CreateActivityRequest>): Promise<CreateActivityResponse> {
    try {
      const response = await apiClient.patch<CreateActivityResponse>(`/activities/${activityId}`, updateData);
      return response.data as CreateActivityResponse;
    } catch (error) {
      //console.error('Update activity failed:', error);
      throw error;
    }
  }

  static async deleteActivity(activityId: string): Promise<void> {
    try {
      await apiClient.delete(`/activities/${activityId}`);
    } catch (error) {
      //console.error('Delete activity failed:', error);
      throw error;
    }
  }

  static async joinActivity(activityId: string): Promise<any> {
    try {
      const response = await apiClient.post(`/activities/${activityId}/join`, {});
      return response.data;
    } catch (error) {
      //console.error('Join activity failed:', error);
      throw error;
    }
  }

  static async leaveActivity(activityId: string): Promise<any> {
    try {
      const response = await apiClient.post(`/activities/${activityId}/leave`, {});
      return response.data;
    } catch (error) {
      //console.error('Leave activity failed:', error);
      throw error;
    }
  }

  static async lockActivity(activityId: string): Promise<CreateActivityResponse> {
    try {
      const response = await apiClient.post<CreateActivityResponse>(`/activities/${activityId}/lock`, {});
      return response.data as CreateActivityResponse;
    } catch (error) {
      //console.error('Lock activity failed:', error);
      throw error;
    }
  }
}