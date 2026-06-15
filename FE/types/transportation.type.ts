// Transportation types matching BE entity structure
export interface Transportation {
  transId: string;                    // BE: transId (UUID)
  tripId: string;                     // BE: tripId
  method: string;                     // BE: method (car, bus, train, flight, etc.)
  distance?: number;                  // BE: distance (nullable, decimal)
  cost?: number;                      // BE: cost (nullable, decimal)
  isLocked: boolean;                  // BE: isLocked (default: false)
  lockedAt?: string;                  // BE: lockedAt (nullable timestamp)
  createdBy: string;                  // BE: createdBy (user ID)
  fromActivityId?: string;            // BE: fromActivityId (nullable UUID)
  toActivityId?: string;              // BE: toActivityId (nullable UUID)
  createdAt: string;                  // BE: createdAt (timestamp)
  updatedAt: string;                  // BE: updatedAt (timestamp)
  
  // Relations (populated by BE)
  trip?: any;                         // BE: Trip relation
  creator?: {                         // BE: User relation
    userId: string;
    username: string;
    email: string;
    avatar_url?: string;
  };
  fromActivity?: any;                 // BE: Activity relation (starting point)
  toActivity?: any;                   // BE: Activity relation (destination)
  participants?: TransportationParticipant[];  // BE: TransportationMember[] relation
}

export interface TransportationParticipant {
  id: string;                         // BE: TransportationMember.id
  transId: string;                    // BE: transId
  userId: string;                     // BE: userId
  joinedAt: string;                   // BE: joinedAt (timestamp)
  user?: {                            // BE: User relation
    userId: string;
    username: string;
    email: string;
    avatar_url?: string;
  };
}

// DTO for creating transportation (matches BE CreateTransportationDto)
export interface CreateTransportationDto {
  tripId: string;                     // Required
  method: string;                     // Required: car, bus, train, flight, etc.
  distance?: number;                  // Optional: in km or miles
  cost?: number;                      // Optional: transportation cost
  fromActivityId?: string;            // Optional: starting activity UUID
  toActivityId?: string;              // Optional: destination activity UUID
  enrolledUserIds?: string[];         // Optional: Array of user IDs to enroll
}

// DTO for updating transportation (matches BE UpdateTransportationDto)
export interface UpdateTransportationDto {
  method?: string;
  distance?: number;
  cost?: number;
  fromActivityId?: string;
  toActivityId?: string;
}
