/**
 * Test script for Firebase Push Notifications
 * Usage: node test-notification.js
 */

const admin = require('firebase-admin');

// Load từ env hoặc hardcode để test
const serviceAccount = {
  projectId: process.env.FIREBASE_PROJECT_ID || 'appco3011',
  privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
  clientEmail:
    process.env.FIREBASE_CLIENT_EMAIL ||
    'firebase-adminsdk-fbsvc@appco3011.iam.gserviceaccount.com',
};

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

// FCM Token từ mobile app (get từ endpoint PUT /auth/fcm-token)
const TEST_FCM_TOKEN = 'PASTE_YOUR_FCM_TOKEN_HERE';

async function testPushNotification() {
  try {
    const message = {
      notification: {
        title: '🎉 Test Notification',
        body: 'This is a test push notification from backend!',
      },
      data: {
        type: 'TEST',
        timestamp: new Date().toISOString(),
      },
      token: TEST_FCM_TOKEN,
    };

    const response = await admin.messaging().send(message);
    console.log('✅ Push notification sent successfully!');
    console.log('Response:', response);
  } catch (error) {
    console.error('❌ Failed to send push notification:', error);
  }
}

testPushNotification();
