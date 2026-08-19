const express = require('express');
const bodyParser = require('body-parser');
const twilio = require('twilio');
const admin = require('firebase-admin');

const app = express();
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

const serviceAccount = require('./serviceAccountKey.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

// Handles incoming forwarded call
app.post('/voice', (req, res) => {
  const twiml = new twilio.twiml.VoiceResponse();
  twiml.say('Hello! I cannot take your call right now. Please leave a voice note after the beep.');
  twiml.record({
    maxLength: 60,
    transcribe: true,
    transcribeCallback: '/handle-transcription',
    action: '/call-ended'
  });

  res.type('text/xml');
  res.send(twiml.toString());
});

// Triggers when transcription & recording finish
app.post('/handle-transcription', async (req, res) => {
  const callerNumber = req.body.From || 'Unknown';
  const transcriptText = req.body.TranscriptionText || 'Voice message received.';
  const audioUrl = req.body.RecordingUrl + '.mp3';

  const message = {
    notification: {
      title: `New Voicemail from ${callerNumber}`,
      body: transcriptText
    },
    data: {
      caller: callerNumber,
      transcript: transcriptText,
      audioUrl: audioUrl
    },
    topic: 'voicemails'
  };

  try {
    await admin.messaging().send(message);
    console.log('Push notification sent');
  } catch (error) {
    console.error('FCM Error:', error);
  }

  res.sendStatus(200);
});

app.post('/call-ended', (req, res) => {
  const twiml = new twilio.twiml.VoiceResponse();
  twiml.say('Thank you. Goodbye.');
  res.type('text/xml');
  res.send(twiml.toString());
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));