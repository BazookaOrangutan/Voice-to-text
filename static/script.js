class VoiceRecorder {
    constructor() {
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.isRecording = false;
        this.recordButton = document.getElementById('recordButton');
        this.recordingStatus = document.getElementById('recordingStatus');
        this.output = document.getElementById('transcriptionOutput');

        this.initializeEventListeners();
    }

    initializeEventListeners() {
        this.recordButton.addEventListener('click', () => {
            if (this.isRecording) {
                this.stopRecording();
            } else {
                this.startRecording();
            }
        });
    }

    async startRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: 16000,
                    channelCount: 1,
                    echoCancellation: true
                }
            });

            this.mediaRecorder = new MediaRecorder(stream);
            this.audioChunks = [];

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                this.sendAudioToServer();
                stream.getTracks().forEach(track => track.stop());
            };

            this.mediaRecorder.start();
            this.isRecording = true;
            this.updateUI();

        } catch (error) {
            console.error('Error starting recording:', error);
            this.output.textContent = 'Error: Cannot access microphone. Please check permissions.';
        }
    }

    stopRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;
            this.updateUI();
        }
    }

    async sendAudioToServer() {
        this.output.textContent = 'Processing...';

        const audioBlob = new Blob(this.audioChunks, { type: 'audio/wav' });
        const formData = new FormData();
        formData.append('file', audioBlob, 'recording.wav');

        try {
            const response = await fetch('/transcribe/', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.status === 'success') {
                this.output.textContent = result.text;
            } else {
                this.output.textContent = 'Error: ' + (result.detail || 'Transcription failed');
            }

        } catch (error) {
            console.error('Error sending audio:', error);
            this.output.textContent = 'Error: Could not connect to server';
        }
    }

    updateUI() {
        if (this.isRecording) {
            this.recordButton.textContent = 'Stop Recording';
            this.recordButton.classList.add('recording');
            this.recordingStatus.classList.remove('hidden');
        } else {
            this.recordButton.textContent = 'Start Recording';
            this.recordButton.classList.remove('recording');
            this.recordingStatus.classList.add('hidden');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new VoiceRecorder();
});