export interface CreateTripRequest {
  name: string;
  description?: string;
  start_date: string; // ISO date string
  end_date: string; // ISO date string
  location: string;
  budget?: number;
  image?: string; // URL
  status?: 'PLANNING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
}

export interface Trip {
  tripId: string;  // Backend uses tripId instead of id
  name: string;
  description?: string;
  start_date: string;
  end_date: string;
  location: string;
  budget?: number;
  image?: string;
  created_by: string;  // Backend uses created_by
  creator?: any;  // Backend includes creator object
  members?: any[];  // Backend includes members array
  activities?: any[];  // Backend includes activities array
  transportations?: any[];  // Backend includes transportations array
  status: 'PLANNING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';  // Backend uses status instead of state
  created_at: string;
  updated_at: string;
}

export interface CreateTripResponse {
  message: string;
  statusCode: number;
  status: string;
  data: Trip;
}

export interface TripsListResponse {
  message: string;
  statusCode: number;
  status: string;
  data: Trip[];
}

export interface TripDetailsResponse {
  message: string;
  statusCode: number;
  status: string;
  data: Trip;
}

export interface ActivityCostDetail {
  type: 'activity';
  id: string;
  name: string;
  totalCost: number;
  numParticipants: number;
  costPerPerson: number;
  userShare: number;
}

export interface TransportationCostDetail {
  type: 'transportation';
  id: string;
  method: string;
  totalCost: number;
  numParticipants: number;
  costPerPerson: number;
  userShare: number;
  fromActivityId?: string;
  toActivityId?: string;
}

export interface TripStatistics {
  totalMembers: number;
  totalActivities: number;
  totalTransportations: number;
  totalUserCost: number;
  activityDetails: ActivityCostDetail[];
  transportationDetails: TransportationCostDetail[];
}

export interface TripStatisticsData {
  trip: Trip;
  statistics: TripStatistics;
}

export interface TripStatisticsResponse {
  message: string;
  statusCode: number;
  status: string;
  data: TripStatisticsData;
}

export interface EndTripData {
  message: string;
  trip: Trip;
  statistics: TripStatisticsData;
}

export interface EndTripResponse {
  message: string;
  statusCode: number;
  status: string;
  data: EndTripData;
}