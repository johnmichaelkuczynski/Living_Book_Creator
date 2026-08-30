import * as sdk from 'microsoft-cognitiveservices-speech-sdk';

const speechKey = process.env.AZURE_SPEECH_KEY;
const speechRegion = process.env.AZURE_SPEECH_REGION;

if (!speechKey || !speechRegion) {
  console.error('❌ AZURE SPEECH: Missing credentials');
} else {
  console.log('✅ AZURE SPEECH: Credentials configured');
}

export async function generateSimpleAudio(text: string, voiceName: string = 'en-US-JennyNeural'): Promise<Buffer> {
  if (!speechKey || !speechRegion) {
    throw new Error('Azure Speech credentials not configured');
  }

  // Clean text for TTS - remove markdown and special characters
  const cleanText = text
    .replace(/\*\*([^*]+)\*\*/g, '$1')       // Remove bold
    .replace(/\*([^*]+)\*/g, '$1')           // Remove italic
    .replace(/#{1,6}\s*/g, '')               // Remove headers
    .replace(/\[([^\]]*)\]/g, '$1')          // Remove brackets
    .replace(/\([^)]*\)/g, '')               // Remove parentheses
    .replace(/[^\w\s.,!?;:\-'"]/g, '')       // Keep only safe characters
    .replace(/\s+/g, ' ')                    // Normalize whitespace
    .trim();

  if (!cleanText) {
    throw new Error('No valid text to synthesize');
  }

  console.log(`🎤 Generating audio for ${cleanText.length} characters`);

  const speechConfig = sdk.SpeechConfig.fromSubscription(speechKey, speechRegion);
  speechConfig.speechSynthesisOutputFormat = sdk.SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3;
  speechConfig.speechSynthesisVoiceName = voiceName;

  return new Promise((resolve, reject) => {
    const synthesizer = new sdk.SpeechSynthesizer(speechConfig);

    synthesizer.speakTextAsync(
      cleanText,
      (result) => {
        synthesizer.close();
        
        if (result.errorDetails) {
          console.error('❌ Azure TTS Error:', result.errorDetails);
          reject(new Error(`TTS failed: ${result.errorDetails}`));
          return;
        }

        if (result.audioData) {
          const audioBuffer = Buffer.from(result.audioData);
          console.log(`✅ Generated ${audioBuffer.length} bytes of audio`);
          resolve(audioBuffer);
        } else {
          reject(new Error('No audio data received'));
        }
      },
      (error) => {
        synthesizer.close();
        console.error('❌ Azure TTS Error:', error);
        reject(error);
      }
    );
  });
}

export async function generateDialogueAudio(dialogue: string): Promise<Buffer> {
  const lines = dialogue.split('\n').filter(line => line.trim());
  console.log(`📝 Parsing dialogue with ${lines.length} lines`);
  const speakerVoiceMap: { [key: string]: string } = {};
  let speakerCount = 0;
  const segments: { voice: string; text: string }[] = [];

  for (const line of lines) {
    let speakerNum = '';
    let text = '';
    let matched = false;

    if (line.match(/^HOST:/i)) {
      speakerNum = '1';
      text = line.replace(/^HOST:\s*/i, '').trim();
      matched = true;
    } else if (line.match(/^GUEST:/i)) {
      speakerNum = '2';
      text = line.replace(/^GUEST:\s*/i, '').trim();
      matched = true;
    }
    
    if (!matched) {
      const speakerPatterns = [
        /^\*?\*?Speaker\s+([12])(?:\s*\([^)]*\))?\s*:\*?\*?\s*(.+)$/i,
        /^Speaker\s+([12]):\s*(.+)$/i,
        /^\*\*Speaker\s+([12])(?:\s*\([^)]*\))?\*\*:\s*(.+)$/i,
        /^([12]):\s*(.+)$/,
      ];
      
      for (const pattern of speakerPatterns) {
        const match = line.match(pattern);
        if (match) {
          speakerNum = match[1];
          text = match[2]?.trim() || '';
          matched = true;
          break;
        }
      }
    }
    
    if (!matched) {
      const genericMatch = line.match(/^"?([A-Za-z][A-Za-z0-9\s]*(?:\s*\([^)]+\))?)\s*:\s*(.+)$/);
      if (genericMatch) {
        const speakerName = genericMatch[1].trim();
        text = genericMatch[2].trim();
        
        if (!speakerVoiceMap[speakerName]) {
          speakerCount++;
          speakerVoiceMap[speakerName] = speakerCount % 2 === 1 ? '1' : '2';
        }
        speakerNum = speakerVoiceMap[speakerName];
        matched = true;
      }
    }

    if (matched && text.length > 0) {
      text = text.replace(/\*\*/g, '').replace(/\*/g, '').replace(/^"|"$/g, '').trim();
      if (text) segments.push({
        voice: speakerNum === '1' ? 'en-US-DavisNeural' : 'en-US-JennyNeural',
        text,
      });
    }
  }

  if (segments.length === 0) {
    console.error('❌ No speaker segments found in dialogue');
    throw new Error(`No valid speaker segments found. Please check dialogue format.`);
  }

  if (!speechKey || !speechRegion) throw new Error('Azure Speech credentials not configured');
  const escapeXml = (value: string) => value
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">${segments
    .map(segment => `<voice name="${segment.voice}">${escapeXml(segment.text)}<break time="350ms"/></voice>`)
    .join('')}</speak>`;
  const speechConfig = sdk.SpeechConfig.fromSubscription(speechKey, speechRegion);
  speechConfig.speechSynthesisOutputFormat = sdk.SpeechSynthesisOutputFormat.Audio16Khz32KBitRateMonoMp3;
  const audio = await new Promise<Buffer>((resolve, reject) => {
    const synthesizer = new sdk.SpeechSynthesizer(speechConfig);
    synthesizer.speakSsmlAsync(ssml, result => {
      synthesizer.close();
      if (result.errorDetails) return reject(new Error(`TTS failed: ${result.errorDetails}`));
      if (!result.audioData) return reject(new Error('No audio data received'));
      resolve(Buffer.from(result.audioData));
    }, error => {
      synthesizer.close();
      reject(error);
    });
  });
  console.log(`🎵 Generated ${audio.length} bytes for ${segments.length} dialogue turns`);
  return audio;
}