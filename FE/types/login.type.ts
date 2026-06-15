export interface LoginRequest {
  username: string; // BE expects username (which is email)
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  phone?: string;
}

export interface LoginResponse {
  message: string;
  statusCode: number;
  status: string;
  data: {
    tokens: {
      accessToken: string;
      refreshToken: string;
    };
    user: {
      id: number;
      email: string;
      username: string;
      phone?: string;
      created_at: string;
      updated_at: string;
    };
  };
}

export interface RegisterResponse {
  message: string;
  statusCode: number;
  status: string;
  data: {
    tokens: {
      accessToken: string;
      refreshToken: string;
    };
    user: {
      id: number;
      email: string;
      username: string;
      phone?: string;
      created_at: string;
      updated_at: string;
    };
  };
}