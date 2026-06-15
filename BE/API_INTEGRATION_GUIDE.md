# 📱 API Integration Guide for Mobile App

## 🔐 Authentication Flow

### 1. Register
```http
POST /auth/register
Content-Type: application/json

{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "SecurePass123",
  "phone": "0123456789"
}
```

**Response:**
```json
{
  "message": "User registered successfully",
  "statusCode": 201,
  "status": "success",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "userId": "uuid",
      "username": "john_doe",
      "email": "john@example.com"
    }
  }
}
```

### 2. Login
```http
POST /auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

**Response:** Same as Register

### 3. Refresh Token
```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

### 4. Update FCM Token (for push notifications)
```http
PUT /auth/fcm-token
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "fcmToken": "eFtGh123456..."
}
```

---

## 🗺️ Trip Management Flow

### 1. Create Trip
```http
POST /trips
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "name": "Trip to Da Nang",
  "description": "Beach vacation with friends",
  "destination": "Da Nang, Vietnam",
  "start_date": "2025-12-01",
  "end_date": "2025-12-10",
  "budget": 5000000
}
```

### 2. Get My Trips (accepted trips only)
```http
GET /trips
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "message": "Trips retrieved successfully",
  "statusCode": 200,
  "status": "success",
  "data": [
    {
      "tripId": "uuid",
      "name": "Trip to Da Nang",
      "destination": "Da Nang, Vietnam",
      "start_date": "2025-12-01",
      "end_date": "2025-12-10",
      "budget": 5000000,
      "status": "PLANNING",
      "creator": {
        "userId": "uuid",
        "username": "john_doe",
        "email": "john@example.com"
      },
      "members": [
        {
          "userId": "uuid",
          "username": "john_doe",
          "role": "CREATOR",
          "status": "ACCEPTED"
        }
      ]
    }
  ]
}
```

### 3. Get Trip Details
```http
GET /trips/{tripId}
Authorization: Bearer {accessToken}
```

### 4. Update Trip (creator only)
```http
PATCH /trips/{tripId}
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "name": "Updated Trip Name",
  "budget": 6000000
}
```

### 5. Delete Trip (creator only)
```http
DELETE /trips/{tripId}
Authorization: Bearer {accessToken}
```

---

## 👥 Trip Invitation Flow

### 1. Invite Member (creator only)
```http
POST /trips/{tripId}/invite
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "email": "friend@example.com"
}
```

**What happens:**
- ✅ User receives email notification
- ✅ User receives in-app notification
- ✅ User receives FCM push notification (if they have fcm_token)

### 2. Get Pending Invitations
```http
GET /trips/invitations/pending
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "message": "Pending invitations retrieved successfully",
  "statusCode": 200,
  "status": "success",
  "data": [
    {
      "tripId": "uuid",
      "name": "Trip to Da Nang",
      "creator": {
        "userId": "uuid",
        "username": "john_doe"
      },
      "members": [...]
    }
  ]
}
```

### 3. Accept Invitation
```http
POST /trips/{tripId}/accept
Authorization: Bearer {accessToken}
```

**What happens:**
- ✅ User becomes a member of the trip
- ✅ Trip creator receives notification: "User accepted your invitation"
- ✅ Trip creator receives FCM push

### 4. Decline Invitation
```http
POST /trips/{tripId}/decline
Authorization: Bearer {accessToken}
```

---

## 🔔 Notification Flow

### 1. Get All Notifications
```http
GET /notifications
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "message": "Notifications retrieved successfully",
  "statusCode": 200,
  "status": "success",
  "data": [
    {
      "notificationId": "uuid",
      "type": "TRIP_INVITATION",
      "title": "Trip Invitation",
      "message": "John invited you to join 'Trip to Da Nang'",
      "isRead": false,
      "createdAt": "2025-10-04T10:00:00Z",
      "metadata": {
        "tripId": "uuid",
        "tripName": "Trip to Da Nang",
        "inviterId": "uuid",
        "inviterName": "john_doe"
      }
    }
  ]
}
```

### 2. Get Unread Count
```http
GET /notifications/unread-count
Authorization: Bearer {accessToken}
```

**Response:**
```json
{
  "message": "Unread count retrieved successfully",
  "statusCode": 200,
  "status": "success",
  "data": {
    "unreadCount": 5
  }
}
```

### 3. Mark Notifications as Read
```http
PATCH /notifications/mark-read
Authorization: Bearer {accessToken}
Content-Type: application/json

{
  "notificationIds": ["uuid1", "uuid2", "uuid3"]
}
```

### 4. Mark All as Read
```http
POST /notifications/mark-all-read
Authorization: Bearer {accessToken}
```

---

## 📱 Complete Mobile App Flow

### A. App Startup
```
1. Check if user is logged in (has valid token)
   - YES → Go to step 2
   - NO → Show Login/Register screen

2. Update FCM token
   PUT /auth/fcm-token
   { "fcmToken": "..." }

3. Fetch initial data in parallel:
   - GET /trips (my trips)
   - GET /trips/invitations/pending (pending invitations)
   - GET /notifications (recent notifications)
   - GET /notifications/unread-count (for badge)
```

### B. Home Screen
```
1. Display list of trips from GET /trips
2. Show badge with unread invitation count
3. Pull to refresh → Re-fetch trips
```

### C. Notifications Screen
```
1. GET /notifications → Display list
2. Show unread badge count from GET /notifications/unread-count
3. When user taps notification:
   - PATCH /notifications/mark-read (mark as read)
   - Navigate based on notification type:
     - TRIP_INVITATION → Navigate to pending invitations
     - MEMBER_JOINED → Navigate to trip details
```

### D. Pending Invitations Screen
```
1. GET /trips/invitations/pending → Display list
2. User taps "Accept":
   - POST /trips/{tripId}/accept
   - Refresh trips list
   - Show success message
3. User taps "Decline":
   - POST /trips/{tripId}/decline
   - Remove from list
```

### E. Trip Details Screen
```
1. GET /trips/{tripId} → Display details
2. If user is creator:
   - Show "Invite Member" button
   - Show "Edit Trip" button
   - Show "Delete Trip" button
```

### F. Create/Invite Flow
```
1. Create trip:
   POST /trips
   { "name": "...", "start_date": "...", ... }

2. Invite members:
   POST /trips/{tripId}/invite
   { "email": "friend@example.com" }

3. Friend receives:
   - Email notification
   - In-app notification
   - FCM push notification
```

---

## 🔥 Firebase Cloud Messaging Setup

### React Native (Firebase)
```javascript
import messaging from '@react-native-firebase/messaging';

// Request permission
const authStatus = await messaging().requestPermission();

// Get FCM token
const fcmToken = await messaging().getToken();

// Send to backend
await fetch('http://your-api.com/auth/fcm-token', {
  method: 'PUT',
  headers: {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ fcmToken }),
});

// Handle foreground messages
messaging().onMessage(async remoteMessage => {
  console.log('FCM Message:', remoteMessage);
  // Show in-app notification
});

// Handle background messages
messaging().setBackgroundMessageHandler(async remoteMessage => {
  console.log('Background FCM Message:', remoteMessage);
});
```

### Flutter (Firebase)
```dart
import 'package:firebase_messaging/firebase_messaging.dart';

// Get FCM token
final fcmToken = await FirebaseMessaging.instance.getToken();

// Send to backend
await http.put(
  Uri.parse('http://your-api.com/auth/fcm-token'),
  headers: {
    'Authorization': 'Bearer $accessToken',
    'Content-Type': 'application/json',
  },
  body: jsonEncode({'fcmToken': fcmToken}),
);

// Handle foreground messages
FirebaseMessaging.onMessage.listen((RemoteMessage message) {
  print('Foreground message: ${message.notification?.title}');
});

// Handle background messages
FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);
```

---

## 🎯 Notification Types

### TRIP_INVITATION
```json
{
  "type": "TRIP_INVITATION",
  "title": "Trip Invitation",
  "message": "John invited you to join 'Trip to Da Nang'",
  "metadata": {
    "tripId": "uuid",
    "tripName": "Trip to Da Nang",
    "inviterId": "uuid",
    "inviterName": "john_doe"
  }
}
```
**Action:** Navigate to Pending Invitations screen

### MEMBER_JOINED
```json
{
  "type": "MEMBER_JOINED",
  "title": "Member Joined Trip",
  "message": "Jane accepted your invitation to 'Trip to Da Nang'",
  "metadata": {
    "tripId": "uuid",
    "tripName": "Trip to Da Nang",
    "memberId": "uuid",
    "memberName": "jane_smith"
  }
}
```
**Action:** Navigate to Trip Details screen

---

## ⚠️ Error Handling

### Common Error Responses

**401 Unauthorized:**
```json
{
  "statusCode": 401,
  "message": "Unauthorized"
}
```
**Action:** Clear tokens, redirect to login

**403 Forbidden:**
```json
{
  "statusCode": 403,
  "message": "Only trip creator can invite members"
}
```
**Action:** Show error message to user

**404 Not Found:**
```json
{
  "statusCode": 404,
  "message": "Trip not found"
}
```
**Action:** Show error, go back

**409 Conflict:**
```json
{
  "statusCode": 409,
  "message": "User already invited or is a member"
}
```
**Action:** Show appropriate message

---

## 🔄 Token Refresh Flow

```javascript
// Intercept 401 responses
axios.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;

    if (error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      // Refresh token
      const { data } = await axios.post('/auth/refresh', {
        refreshToken: getRefreshToken()
      });

      // Save new tokens
      setAccessToken(data.data.accessToken);
      setRefreshToken(data.data.refreshToken);

      // Retry original request
      originalRequest.headers['Authorization'] = `Bearer ${data.data.accessToken}`;
      return axios(originalRequest);
    }

    return Promise.reject(error);
  }
);
```

---

## 📊 API Summary Table

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/auth/register` | POST | No | Register new user |
| `/auth/login` | POST | No | Login user |
| `/auth/refresh` | POST | No | Refresh access token |
| `/auth/fcm-token` | PUT | Yes | Update FCM token |
| `/trips` | GET | Yes | Get my trips |
| `/trips` | POST | Yes | Create trip |
| `/trips/{tripId}` | GET | Yes | Get trip details |
| `/trips/{tripId}` | PATCH | Yes | Update trip |
| `/trips/{tripId}` | DELETE | Yes | Delete trip |
| `/trips/{tripId}/invite` | POST | Yes | Invite member |
| `/trips/invitations/pending` | GET | Yes | Get pending invitations |
| `/trips/{tripId}/accept` | POST | Yes | Accept invitation |
| `/trips/{tripId}/decline` | POST | Yes | Decline invitation |
| `/notifications` | GET | Yes | Get notifications |
| `/notifications/unread-count` | GET | Yes | Get unread count |
| `/notifications/mark-read` | PATCH | Yes | Mark as read |
| `/notifications/mark-all-read` | POST | Yes | Mark all as read |

---

## 🚀 Quick Start Checklist for App Team

- [ ] Setup authentication (register/login)
- [ ] Implement token refresh logic
- [ ] Setup Firebase Cloud Messaging
- [ ] Update FCM token on app start
- [ ] Implement trip list screen
- [ ] Implement pending invitations screen
- [ ] Implement notifications screen with unread badge
- [ ] Handle FCM push notifications (foreground/background)
- [ ] Implement accept/decline invitation actions
- [ ] Test complete flow: invite → notification → accept
- [ ] Handle error cases (401, 403, 404, etc.)

---

## 📞 Support

- **API Base URL:** `http://your-api-url.com`
- **Swagger Docs:** `http://your-api-url.com/docs`
- **Backend Team Contact:** [Your contact info]

---

**Generated on:** 2025-10-04
**Version:** 1.0.0
