import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Type,
  PenTool,
  Smile,
  Music,
  MapPin,
  AtSign,
  Link2,
  BarChart2,
  HelpCircle,
  Sliders,
  Sparkles,
  Upload,
  Camera,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Star,
  Send,
  Clock,
  Move,
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  Maximize2,
  Minimize2,
  Download,
  Volume2,
  VolumeX,
  RefreshCw,
  Play,
  Square,
  Video,
  Image as ImageIcon,
  Check,
  Undo2,
  Sun,
  Hash,
  Share2,
  Plus
} from 'lucide-react';
import { useChat } from '../context/ChatContext';
import { useAuth } from '../context/AuthContext';
import {
  StoryFontStyle,
  StoryTextBgStyle,
  StoryFloatingSticker,
  StoryTextLayer,
  StoryQuizSticker
} from '../types';
import { storyAudio } from '../utils/storyAudio';

interface AddStoryModalProps {
  onClose: () => void;
}

const GRADIENT_PRESETS = [
  { name: 'Flare Sunset', val: 'from-fuchsia-600 via-rose-500 to-amber-400' },
  { name: 'Pitch Noir', val: 'from-black via-zinc-900 to-zinc-800' },
  { name: 'Electric Cyber', val: 'from-indigo-600 via-purple-600 to-pink-500' },
  { name: 'Emerald Aurora', val: 'from-emerald-600 via-teal-600 to-cyan-600' },
  { name: 'Midnight Ocean', val: 'from-slate-900 via-blue-900 to-indigo-950' },
  { name: 'Minimalist Slate', val: 'from-zinc-800 via-zinc-700 to-zinc-600' }
];

const PHOTO_TEMPLATES = [
  {
    label: 'Neon Studio',
    url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=700&auto=format&fit=crop&q=80'
  },
  {
    label: 'City Night',
    url: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=700&auto=format&fit=crop&q=80'
  },
  {
    label: 'Abstract 3D',
    url: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=700&auto=format&fit=crop&q=80'
  },
  {
    label: 'Editorial Art',
    url: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=700&auto=format&fit=crop&q=80'
  }
];

const STORY_FILTERS = [
  { id: 'normal', name: 'Normal', css: '' },
  { id: 'clarendon', name: 'Clarendon', css: 'contrast-125 saturate-125' },
  { id: 'gingham', name: 'Gingham', css: 'brightness-105 contrast-95 sepia-[.15]' },
  { id: 'moon', name: 'Moon (B&W)', css: 'grayscale contrast-125 brightness-105' },
  { id: 'lark', name: 'Lark', css: 'brightness-110 saturate-115 contrast-95' },
  { id: 'cyber', name: 'Cyber', css: 'hue-rotate-15 saturate-150 contrast-115' },
  { id: 'vintage', name: 'Warm Vintage', css: 'sepia-[.28] contrast-110 saturate-110' },
  { id: 'lofi', name: 'Lo-Fi', css: 'contrast-140 saturate-110 brightness-95' },
  { id: 'tokyo', name: 'Tokyo Noir', css: 'grayscale contrast-150 brightness-90' },
  { id: 'drama', name: 'Drama', css: 'contrast-130 brightness-105 saturate-135' }
];

const FONT_STYLES: { id: StoryFontStyle; label: string; className: string }[] = [
  { id: 'classic', label: 'Classic', className: 'font-sans font-bold' },
  { id: 'modern', label: 'Modern', className: 'font-display uppercase tracking-widest font-extrabold' },
  { id: 'neon', label: 'Neon', className: 'font-sans italic font-bold drop-shadow-[0_0_15px_rgba(255,255,255,0.95)]' },
  { id: 'typewriter', label: 'Typewriter', className: 'font-mono font-semibold tracking-tight' },
  { id: 'strong', label: 'Strong', className: 'font-display font-black italic tracking-tight' },
  { id: 'serif', label: 'Serif', className: 'font-serif italic font-bold' },
  { id: 'bubble', label: 'Bubble', className: 'font-sans font-black tracking-wide uppercase' },
  { id: 'signature', label: 'Signature', className: 'font-serif italic font-medium tracking-wide' }
];

const TEXT_COLORS = [
  '#FFFFFF',
  '#000000',
  '#FF3B30',
  '#FF9500',
  '#FFCC00',
  '#34C759',
  '#38BDF8',
  '#007AFF',
  '#5856D6',
  '#AF52DE',
  '#FF2D55',
  '#A2845E',
  '#E5E5EA',
  '#636366',
  '#2C2C2E',
  '#1C1C1E'
];

const MUSIC_TRACKS = [
  { id: 'the-weeknd', title: 'Blinding Lights', artist: 'The Weeknd', genre: 'Synthpop · 3:20' },
  { id: 'peggy-gou', title: '(It Goes Like) Nanana', artist: 'Peggy Gou', genre: 'Electronic · 3:51' },
  { id: 'daft-punk', title: 'Veridis Quo', artist: 'Daft Punk', genre: 'French Touch · 5:44' },
  { id: 'fred-again', title: 'Delilah (pull me out)', artist: 'Fred again..', genre: 'House · 4:10' },
  { id: 'tycho', title: 'Awake', artist: 'Tycho', genre: 'Lo-Fi Chill · 4:43' },
  { id: 'sza', title: 'Snooze', artist: 'SZA', genre: 'R&B · 3:21' },
  { id: 'billie-eilish', title: 'Birds of a Feather', artist: 'Billie Eilish', genre: 'Pop · 3:18' },
  { id: 'taylor-swift', title: 'Cruel Summer', artist: 'Taylor Swift', genre: 'Pop · 2:58' }
];

const TRENDING_LOCATIONS = [
  'New York, NY',
  'Paris, France',
  'Tokyo, Japan',
  'London, UK',
  'Los Angeles, CA',
  'Miami, Florida',
  'Dubai, UAE',
  'Rome, Italy',
  'Seoul, South Korea',
  'Bali, Indonesia'
];

const QUICK_EMOJIS = ['🔥', '❤️', '✨', '🚀', '💯', '🎉', '😍', '⚡', '🎧', '🥂', '👑', '💎', '🌸', '👀', '😎', '💀', '🍕', '☕'];

export const AddStoryModal: React.FC<AddStoryModalProps> = ({ onClose }) => {
  const { postStory, availableUsers } = useChat();
  const { currentUser } = useAuth();

  // Active Tool Panel
  const [activeTool, setActiveTool] = useState<
    'none' | 'text' | 'draw' | 'stickers' | 'filters' | 'media' | 'adjust'
  >('text');

  // Story Canvas Media State
  const [photoUrl, setPhotoUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [selectedGradient, setSelectedGradient] = useState(GRADIENT_PRESETS[0].val);
  const [selectedFilter, setSelectedFilter] = useState('normal');

  // Sparkles & Vignette FX
  const [sparklesEffect, setSparklesEffect] = useState(false);
  const [vignetteEffect, setVignetteEffect] = useState(false);

  // Photo / Video Adjustments
  const [photoScale, setPhotoScale] = useState(1);
  const [photoPanX, setPhotoPanX] = useState(0);
  const [photoPanY, setPhotoPanY] = useState(0);
  const [photoRotation, setPhotoRotation] = useState(0);
  const [photoFitMode, setPhotoFitMode] = useState<'cover' | 'contain'>('contain');
  const [photoFlipped, setPhotoFlipped] = useState(false);
  const [isPanningPhoto, setIsPanningPhoto] = useState(false);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const panStartRef = useRef<{ clientX: number; clientY: number; startPanX: number; startPanY: number }>({
    clientX: 0,
    clientY: 0,
    startPanX: 0,
    startPanY: 0
  });

  // Primary Text Layer
  const [text, setText] = useState('');
  const [fontStyle, setFontStyle] = useState<StoryFontStyle>('classic');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [textBgStyle, setTextBgStyle] = useState<StoryTextBgStyle>('none');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('center');
  const [textSize, setTextSize] = useState(24);
  const [textPosition, setTextPosition] = useState<'top' | 'center' | 'bottom'>('center');

  // Multi-Text Layers
  const [textLayers, setTextLayers] = useState<StoryTextLayer[]>([]);
  const [activeTextLayerId, setActiveTextLayerId] = useState<string | null>(null);

  // Freehand Drawing State & History (Undo)
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushColor, setBrushColor] = useState('#FFFFFF');
  const [brushSize, setBrushSize] = useState(6);
  const [brushMode, setBrushMode] = useState<'pen' | 'neon' | 'highlighter' | 'eraser'>('neon');
  const [drawingHistory, setDrawingHistory] = useState<ImageData[]>([]);
  const [hasDrawing, setHasDrawing] = useState(false);

  // Camera & Video Recording
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraMode, setCameraMode] = useState<'photo' | 'video'>('photo');
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<Blob[]>([]);
  const recordIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Interactive Stickers State
  const [musicSticker, setMusicSticker] = useState('');
  const [locationSticker, setLocationSticker] = useState('');
  const [mentionSticker, setMentionSticker] = useState('');
  const [actionLink, setActionLink] = useState('');
  const [actionLinkTitle, setActionLinkTitle] = useState('Visit Link 🔗');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('YES 🔥');
  const [pollOpt2, setPollOpt2] = useState('NO 👀');
  const [questionPrompt, setQuestionPrompt] = useState('');
  const [emojiSliderQuestion, setEmojiSliderQuestion] = useState('');
  const [emojiSliderEmoji, setEmojiSliderEmoji] = useState('🔥');
  const [countdownTitle, setCountdownTitle] = useState('');
  const [countdownTime, setCountdownTime] = useState('Tonight · 9:00 PM');
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptions, setQuizOptions] = useState<string[]>(['Option A', 'Option B', 'Option C', 'Option D']);
  const [quizCorrectIdx, setQuizCorrectIdx] = useState(0);
  const [timeSticker, setTimeSticker] = useState('');
  const [temperatureSticker, setTemperatureSticker] = useState('');
  const [hashtagSticker, setHashtagSticker] = useState('');
  const [addYoursPrompt, setAddYoursPrompt] = useState('');
  const [floatingStickers, setFloatingStickers] = useState<StoryFloatingSticker[]>([]);
  const [stickerDrawerTab, setStickerDrawerTab] = useState<'all' | 'interactive' | 'music' | 'emojis'>('all');

  // Music Preview
  const [previewingMusic, setPreviewingMusic] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach(t => t.stop());
      }
      if (recordIntervalRef.current) {
        clearInterval(recordIntervalRef.current);
      }
      storyAudio.stopStoryMusic();
    };
  }, []);

  const resetPhotoAdjustments = () => {
    setPhotoScale(1);
    setPhotoPanX(0);
    setPhotoPanY(0);
    setPhotoRotation(0);
    setPhotoFitMode('contain');
    setPhotoFlipped(false);
  };

  // Panning
  const handlePhotoMouseDown = (e: React.MouseEvent) => {
    if (!photoUrl) return;
    setIsPanningPhoto(true);
    panStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startPanX: photoPanX,
      startPanY: photoPanY
    };
  };

  const handlePhotoMouseMove = (e: React.MouseEvent) => {
    if (!isPanningPhoto) return;
    const dx = e.clientX - panStartRef.current.clientX;
    const dy = e.clientY - panStartRef.current.clientY;
    setPhotoPanX(Math.round(panStartRef.current.startPanX + dx));
    setPhotoPanY(Math.round(panStartRef.current.startPanY + dy));
  };

  const handlePhotoMouseUp = () => setIsPanningPhoto(false);

  // 2-Finger Pinch-to-Zoom & Pan for Story Photos & Videos
  const handlePhotoTouchStart = (e: React.TouchEvent) => {
    if (!photoUrl) return;
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      pinchStartDistRef.current = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      pinchStartScaleRef.current = photoScale;
      setIsPanningPhoto(false);
    } else if (e.touches.length === 1) {
      const t = e.touches[0];
      setIsPanningPhoto(true);
      panStartRef.current = {
        clientX: t.clientX,
        clientY: t.clientY,
        startPanX: photoPanX,
        startPanY: photoPanY
      };
    }
  };

  const handlePhotoTouchMove = (e: React.TouchEvent) => {
    if (!photoUrl) return;
    if (e.touches.length === 2 && pinchStartDistRef.current !== null) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const currentDist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const ratio = currentDist / pinchStartDistRef.current;
      const nextScale = Math.min(Math.max(pinchStartScaleRef.current * ratio, 0.5), 4.0);
      setPhotoScale(Number(nextScale.toFixed(2)));
    } else if (e.touches.length === 1 && isPanningPhoto) {
      const t = e.touches[0];
      const dx = t.clientX - panStartRef.current.clientX;
      const dy = t.clientY - panStartRef.current.clientY;
      setPhotoPanX(Math.round(panStartRef.current.startPanX + dx));
      setPhotoPanY(Math.round(panStartRef.current.startPanY + dy));
    }
  };

  const handlePhotoTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = null;
    }
    if (e.touches.length === 0) {
      setIsPanningPhoto(false);
    }
  };

  // File Upload (Photo or Video)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file);
      setPhotoUrl(url);
      setMediaType('video');
      setPhotoFitMode('cover');
      resetPhotoAdjustments();
      setActiveTool('adjust');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
        setMediaType('image');
        setPhotoFitMode('contain');
        resetPhotoAdjustments();
        setActiveTool('adjust');
      }
    };
    reader.readAsDataURL(file);
  };

  // Camera Management
  const startCamera = async (facing: 'user' | 'environment' = cameraFacing) => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(t => t.stop());
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing },
        audio: cameraMode === 'video'
      });
      cameraStreamRef.current = stream;
      setCameraFacing(facing);
      setIsCameraActive(true);
      setTimeout(() => {
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream;
        }
      }, 100);
    } catch {
      fileInputRef.current?.click();
    }
  };

  const toggleCameraFacing = () => {
    const nextFacing = cameraFacing === 'user' ? 'environment' : 'user';
    startCamera(nextFacing);
  };

  const snapCameraPhoto = () => {
    if (!videoPreviewRef.current) return;
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = videoPreviewRef.current.videoWidth || 720;
    tempCanvas.height = videoPreviewRef.current.videoHeight || 1280;
    const ctx = tempCanvas.getContext('2d');
    if (ctx) {
      if (cameraFacing === 'user') {
        ctx.translate(tempCanvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(videoPreviewRef.current, 0, 0, tempCanvas.width, tempCanvas.height);
      setPhotoUrl(tempCanvas.toDataURL('image/jpeg', 0.9));
      setMediaType('image');
    }
    stopCameraStream();
    setActiveTool('filters');
  };

  const startVideoRecording = () => {
    if (!cameraStreamRef.current) return;
    try {
      videoChunksRef.current = [];
      const recorder = new MediaRecorder(cameraStreamRef.current);
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          videoChunksRef.current.push(e.data);
        }
      };
      recorder.onstop = () => {
        const blob = new Blob(videoChunksRef.current, { type: 'video/mp4' });
        const url = URL.createObjectURL(blob);
        setPhotoUrl(url);
        setMediaType('video');
        setPhotoFitMode('cover');
        stopCameraStream();
        setActiveTool('filters');
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecordingVideo(true);
      setRecordingSeconds(0);

      recordIntervalRef.current = setInterval(() => {
        setRecordingSeconds(sec => {
          if (sec >= 30) {
            stopVideoRecording();
            return sec;
          }
          return sec + 1;
        });
      }, 1000);
    } catch {
      snapCameraPhoto();
    }
  };

  const stopVideoRecording = () => {
    if (recordIntervalRef.current) {
      clearInterval(recordIntervalRef.current);
      recordIntervalRef.current = null;
    }
    setIsRecordingVideo(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(t => t.stop());
      cameraStreamRef.current = null;
    }
    setIsCameraActive(false);
    setIsRecordingVideo(false);
  };

  // Freehand Drawing with Undo History
  const saveDrawingState = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setDrawingHistory(prev => [...prev.slice(-15), imgData]);
  };

  const undoLastStroke = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || drawingHistory.length === 0) return;
    const prevHistory = [...drawingHistory];
    prevHistory.pop(); // pop current
    const last = prevHistory[prevHistory.length - 1];
    if (last) {
      ctx.putImageData(last, 0, 0);
      setDrawingHistory(prevHistory);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setDrawingHistory([]);
      setHasDrawing(false);
    }
  };

  const getCanvasPoint = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height
    };
  };

  const startDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'draw') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    saveDrawingState();
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);

    if (brushMode === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = brushSize * 2.5;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = brushMode === 'highlighter' ? brushSize * 2.5 : brushSize;
      ctx.strokeStyle = brushMode === 'highlighter' ? `${brushColor}77` : brushColor;
      ctx.shadowBlur = brushMode === 'neon' ? 14 : 0;
      ctx.shadowColor = brushMode === 'neon' ? brushColor : 'transparent';
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    setIsDrawing(true);
    setHasDrawing(true);
  };

  const moveDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || activeTool !== 'draw') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endDraw = () => setIsDrawing(false);

  const clearDrawing = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setDrawingHistory([]);
    setHasDrawing(false);
  };

  // Multi-Text Handlers
  const addExtraTextLayer = () => {
    const newLayer: StoryTextLayer = {
      id: `txt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      text: 'New Text',
      fontStyle: 'modern',
      textColor: '#FFFFFF',
      textBgStyle: 'solid-black',
      textAlign: 'center',
      textSize: 22,
      x: 50,
      y: 40 + Math.random() * 20
    };
    setTextLayers(prev => [...prev, newLayer]);
    setActiveTextLayerId(newLayer.id);
  };

  const updateActiveTextLayer = (updates: Partial<StoryTextLayer>) => {
    if (!activeTextLayerId) return;
    setTextLayers(prev =>
      prev.map(l => (l.id === activeTextLayerId ? { ...l, ...updates } : l))
    );
  };

  const removeTextLayer = (id: string) => {
    setTextLayers(prev => prev.filter(l => l.id !== id));
    if (activeTextLayerId === id) setActiveTextLayerId(null);
  };

  // Floating Emojis
  const addFloatingEmoji = (emoji: string) => {
    setFloatingStickers(prev => [
      ...prev,
      {
        id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        content: emoji,
        x: 20 + Math.floor(Math.random() * 60),
        y: 25 + Math.floor(Math.random() * 50)
      }
    ]);
  };

  const removeFloatingSticker = (id: string) => {
    setFloatingStickers(prev => prev.filter(s => s.id !== id));
  };

  // Music Selection & Sound Preview
  const handleSelectMusic = (title: string, artist: string) => {
    const fullTag = `${artist} · ${title}`;
    if (musicSticker === fullTag) {
      setMusicSticker('');
      storyAudio.stopStoryMusic();
      setPreviewingMusic(null);
    } else {
      setMusicSticker(fullTag);
      storyAudio.playStoryMusic(fullTag);
      setPreviewingMusic(fullTag);
    }
  };

  // Export & Download Story PNG
  const handleDownloadStory = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Fill background
    ctx.fillStyle = '#111114';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const link = document.createElement('a');
    link.download = `chatflayer-story-${Date.now()}.png`;
    link.href = photoUrl || canvas.toDataURL('image/png');
    link.click();
  };

  // Publish Story
  const handlePublishStory = async (audience: 'everyone' | 'close_friends') => {
    let drawingDataUrl: string | undefined;
    if (hasDrawing && canvasRef.current) {
      drawingDataUrl = canvasRef.current.toDataURL('image/png');
    }

    const quizData: StoryQuizSticker | undefined = quizQuestion.trim()
      ? {
          question: quizQuestion.trim(),
          options: quizOptions.map(o => o.trim() || 'Choice'),
          correctOptionIdx: quizCorrectIdx,
          votes: {}
        }
      : undefined;

    await postStory({
      text: text.trim() || 'Sharing a moment ✨',
      mediaUrl: photoUrl.trim() || undefined,
      mediaType,
      backgroundGradient: selectedGradient,
      fontStyle,
      textColor,
      textBgStyle,
      textAlign,
      textSize,
      textPosition,
      filter: selectedFilter,
      drawingDataUrl,
      musicSticker: musicSticker || undefined,
      pollQuestion: pollQuestion.trim() || undefined,
      pollOptions: [pollOpt1.trim() || 'YES 🔥', pollOpt2.trim() || 'NO 👀'],
      locationSticker: locationSticker.trim() || undefined,
      mentionSticker: mentionSticker.trim() || undefined,
      actionLink: actionLink.trim() || undefined,
      questionPrompt: questionPrompt.trim() || undefined,
      emojiSlider: emojiSliderQuestion.trim()
        ? { emoji: emojiSliderEmoji, question: emojiSliderQuestion.trim(), value: 85 }
        : undefined,
      countdownSticker: countdownTitle.trim()
        ? { title: countdownTitle.trim(), timeLabel: countdownTime.trim() || 'Tonight · 9:00 PM' }
        : undefined,
      quizSticker: quizData,
      timeSticker: timeSticker || undefined,
      temperatureSticker: temperatureSticker || undefined,
      hashtagSticker: hashtagSticker.trim() || undefined,
      addYoursPrompt: addYoursPrompt.trim() || undefined,
      sparklesEffect,
      vignetteEffect,
      textLayers,
      floatingStickers,
      mediaAdjustments: photoUrl.trim()
        ? {
            scale: photoScale,
            panX: photoPanX,
            panY: photoPanY,
            rotation: photoRotation,
            fitMode: photoFitMode,
            isFlipped: photoFlipped
          }
        : undefined,
      audience
    });

    storyAudio.stopStoryMusic();
    onClose();
  };

  const currentFilterCss = STORY_FILTERS.find(f => f.id === selectedFilter)?.css || '';
  const currentFontCss = FONT_STYLES.find(f => f.id === fontStyle)?.className || 'font-sans font-bold';

  const getTextBgClass = (bgStyle = textBgStyle) => {
    if (bgStyle === 'solid-black') return 'bg-black text-white px-4 py-2 rounded-2xl shadow-xl';
    if (bgStyle === 'solid-white') return 'bg-white text-black px-4 py-2 rounded-2xl shadow-xl';
    if (bgStyle === 'glass') return 'bg-black/45 backdrop-blur-md text-white px-4 py-2 rounded-2xl border border-white/20';
    return 'drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]';
  };

  return (
    <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-2 sm:p-4 backdrop-blur-2xl animate-in fade-in select-none">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      <div className="w-full max-w-4xl h-[94vh] max-h-[860px] bg-[#0A0A0D] border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row">
        {/* ======================================================== */}
        {/* LEFT / CENTER: Authentic 9:16 Story Canvas     */}
        {/* ======================================================== */}
        <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[380px]">
          <div
            className={`relative w-full h-full max-w-[390px] bg-gradient-to-br ${selectedGradient} overflow-hidden flex flex-col justify-between shadow-2xl md:rounded-2xl border border-white/10`}
          >
            {/* Live Camera View */}
            {isCameraActive ? (
              <div className="absolute inset-0 z-10 bg-black flex flex-col items-center justify-center overflow-hidden">
                <video
                  ref={videoPreviewRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${cameraFacing === 'user' ? '-scale-x-100' : ''}`}
                />

                {/* Live Recording Indicator */}
                {isRecordingVideo && (
                  <div className="absolute top-4 left-1/2 -translate-x-1/2 px-3 py-1 bg-rose-600/90 text-white rounded-full text-xs font-mono font-bold flex items-center gap-2 shadow-lg animate-pulse">
                    <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping" />
                    <span>REC 00:{recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds}</span>
                  </div>
                )}

                {/* Shutter / Record Bottom Bar */}
                <div className="absolute bottom-6 inset-x-0 flex flex-col items-center gap-4 z-20">
                  <div className="flex items-center gap-6">
                    <button
                      type="button"
                      onClick={() => setCameraMode(cameraMode === 'photo' ? 'video' : 'photo')}
                      className="px-3.5 py-1.5 rounded-full bg-black/60 text-white text-xs font-bold border border-white/20 capitalize"
                    >
                      {cameraMode === 'photo' ? '📸 Photo' : '🎥 Video'}
                    </button>
                    <button
                      type="button"
                      onClick={toggleCameraFacing}
                      className="w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center border border-white/20"
                      title="Flip Camera (Front/Back)"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={stopCameraStream}
                      className="px-4 py-2 rounded-full bg-black/70 text-white text-xs font-bold border border-white/20"
                    >
                      Cancel
                    </button>
                    {cameraMode === 'photo' ? (
                      <button
                        type="button"
                        onClick={snapCameraPhoto}
                        className="w-16 h-16 rounded-full bg-white border-4 border-zinc-400 shadow-2xl active:scale-95 transition"
                        title="Snap Photo"
                      />
                    ) : isRecordingVideo ? (
                      <button
                        type="button"
                        onClick={stopVideoRecording}
                        className="w-16 h-16 rounded-full bg-rose-600 border-4 border-white shadow-2xl flex items-center justify-center animate-pulse"
                        title="Stop Video Recording"
                      >
                        <Square className="w-6 h-6 text-white fill-white" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={startVideoRecording}
                        className="w-16 h-16 rounded-full bg-rose-600 border-4 border-white shadow-2xl flex items-center justify-center active:scale-95 transition"
                        title="Start Video Recording"
                      >
                        <Video className="w-6 h-6 text-white" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              photoUrl && (
                <div
                  data-allow-zoom="true"
                  className={`story-canvas allow-zoom absolute inset-0 w-full h-full overflow-hidden bg-black flex items-center justify-center ${
                    activeTool === 'adjust' ? 'cursor-grab active:cursor-grabbing ring-2 ring-white/40 ring-inset' : ''
                  }`}
                  onMouseDown={handlePhotoMouseDown}
                  onMouseMove={handlePhotoMouseMove}
                  onMouseUp={handlePhotoMouseUp}
                  onMouseLeave={handlePhotoMouseUp}
                  onTouchStart={handlePhotoTouchStart}
                  onTouchMove={handlePhotoTouchMove}
                  onTouchEnd={handlePhotoTouchEnd}
                >
                  {/* Atmospheric Backdrop */}
                  {photoFitMode === 'contain' && mediaType === 'image' && (
                    <img
                      src={photoUrl}
                      alt="Backdrop blur"
                      className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-110 pointer-events-none"
                    />
                  )}

                  {mediaType === 'video' ? (
                    <video
                      src={photoUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      style={{
                        transform: `translate(${photoPanX}px, ${photoPanY}px) scale(${photoScale}) rotate(${photoRotation}deg) ${
                          photoFlipped ? 'scaleX(-1)' : ''
                        }`,
                        objectFit: photoFitMode
                      }}
                      className={`relative z-10 w-full h-full select-none ${currentFilterCss}`}
                    />
                  ) : (
                    <img
                      src={photoUrl}
                      alt="Story"
                      style={{
                        transform: `translate(${photoPanX}px, ${photoPanY}px) scale(${photoScale}) rotate(${photoRotation}deg) ${
                          photoFlipped ? 'scaleX(-1)' : ''
                        }`,
                        objectFit: photoFitMode,
                        transition: isPanningPhoto ? 'none' : 'transform 0.15s ease-out'
                      }}
                      className={`relative z-10 w-full h-full select-none pointer-events-none ${currentFilterCss}`}
                      draggable={false}
                    />
                  )}

                  {/* Quick Fit/Fill Toggle */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPhotoFitMode(prev => (prev === 'contain' ? 'cover' : 'contain'));
                    }}
                    className="absolute bottom-4 right-4 z-20 px-3 py-1.5 rounded-full bg-black/80 hover:bg-black text-white text-[11px] font-bold border border-white/20 backdrop-blur-md flex items-center gap-1.5 shadow-xl transition"
                  >
                    {photoFitMode === 'contain' ? (
                      <>
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Fill (Crop)</span>
                      </>
                    ) : (
                      <>
                        <Minimize2 className="w-3.5 h-3.5" />
                        <span>Fit (Full)</span>
                      </>
                    )}
                  </button>
                </div>
              )
            )}

            {/* Sparkles (KiraKira) Particle Overlay */}
            {sparklesEffect && (
              <div className="absolute inset-0 pointer-events-none z-15 overflow-hidden">
                {[...Array(16)].map((_, i) => (
                  <span
                    key={i}
                    style={{
                      left: `${(i * 19) % 95}%`,
                      top: `${(i * 23) % 90}%`,
                      animationDelay: `${(i * 0.25).toFixed(1)}s`
                    }}
                    className="absolute text-yellow-300 text-sm animate-ping drop-shadow-[0_0_8px_gold]"
                  >
                    ✨
                  </span>
                ))}
              </div>
            )}

            {/* Cinematic Vignette Overlay */}
            {vignetteEffect && (
              <div className="absolute inset-0 pointer-events-none z-15 shadow-[inset_0_0_90px_rgba(0,0,0,0.85)]" />
            )}

            {/* Freehand HTML5 Canvas Layer */}
            <canvas
              ref={canvasRef}
              width={390}
              height={690}
              onMouseDown={startDraw}
              onMouseMove={moveDraw}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
              onTouchStart={startDraw}
              onTouchMove={moveDraw}
              onTouchEnd={endDraw}
              className={`absolute inset-0 w-full h-full z-15 ${
                activeTool === 'draw' ? 'cursor-crosshair pointer-events-auto' : 'pointer-events-none'
              }`}
            />

            {/* Top Studio Toolbar */}
            <div className="relative z-20 p-3 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent">
              <button
                type="button"
                onClick={() => {
                  storyAudio.stopStoryMusic();
                  onClose();
                }}
                className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-md flex items-center justify-center border border-white/15"
                title="Discard Story"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTool('media')}
                  className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center border transition ${
                    activeTool === 'media'
                      ? 'bg-white text-black border-white'
                      : 'bg-black/55 text-white border-white/15 hover:bg-black/75'
                  }`}
                  title="Upload / Camera / Backgrounds"
                >
                  <Upload className="w-4 h-4" />
                </button>

                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setActiveTool('adjust')}
                    className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center border transition ${
                      activeTool === 'adjust'
                        ? 'bg-white text-black border-white'
                        : 'bg-black/55 text-white border-white/15 hover:bg-black/75'
                    }`}
                    title="Scale, Pan & Rotate"
                  >
                    <Move className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveTool('text')}
                  className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center border font-serif font-bold text-xs transition ${
                    activeTool === 'text'
                      ? 'bg-white text-black border-white'
                      : 'bg-black/55 text-white border-white/15 hover:bg-black/75'
                  }`}
                  title="Typography & Text Layers"
                >
                  Aa
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTool('draw')}
                  className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center border transition ${
                    activeTool === 'draw'
                      ? 'bg-white text-black border-white'
                      : 'bg-black/55 text-white border-white/15 hover:bg-black/75'
                  }`}
                  title="Freehand Doodle & Neon Pen"
                >
                  <PenTool className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTool('stickers')}
                  className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center border transition ${
                    activeTool === 'stickers'
                      ? 'bg-white text-black border-white'
                      : 'bg-black/55 text-white border-white/15 hover:bg-black/75'
                  }`}
                  title="Interactive Stickers (Music, Poll, Quiz, Location, Slider)"
                >
                  <Smile className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTool('filters')}
                  className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center border transition ${
                    activeTool === 'filters'
                      ? 'bg-white text-black border-white'
                      : 'bg-black/55 text-white border-white/15 hover:bg-black/75'
                  }`}
                  title="Color Grades & Filters"
                >
                  <Sparkles className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleDownloadStory}
                  className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 text-white backdrop-blur-md flex items-center justify-center border border-white/15"
                  title="Save Story Image to Device"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Interactive Story Canvas Elements Stream */}
            <div
              className={`relative z-10 flex-1 px-4 py-3 flex flex-col ${
                textPosition === 'top'
                  ? 'justify-start pt-3'
                  : textPosition === 'bottom'
                  ? 'justify-end pb-4'
                  : 'justify-center'
              } items-center gap-2.5 overflow-y-auto no-scrollbar pointer-events-none`}
            >
              {/* Music Sticker Pill */}
              {musicSticker && (
                <div className="pointer-events-auto inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-white/20 text-white text-xs font-semibold shadow-xl animate-in slide-in-from-top-2">
                  <div className="flex items-center gap-0.5">
                    <span className="w-1 h-3 bg-rose-500 rounded-full animate-bounce" />
                    <span className="w-1 h-4 bg-amber-400 rounded-full animate-bounce delay-75" />
                    <span className="w-1 h-2 bg-pink-500 rounded-full animate-bounce delay-150" />
                  </div>
                  <span className="truncate max-w-[200px]">{musicSticker}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMusicSticker('');
                      storyAudio.stopStoryMusic();
                    }}
                    className="ml-1 text-zinc-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Time & Weather & Hashtag & Add Yours Row */}
              {(timeSticker || temperatureSticker || hashtagSticker || addYoursPrompt) && (
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
                  {timeSticker && (
                    <div className="px-3.5 py-1.5 rounded-2xl bg-white text-black font-mono font-black text-sm tracking-widest shadow-xl flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-zinc-700" />
                      <span>{timeSticker}</span>
                    </div>
                  )}
                  {temperatureSticker && (
                    <div className="px-3.5 py-1.5 rounded-2xl bg-white/95 text-zinc-950 font-bold text-xs shadow-xl flex items-center gap-1">
                      <Sun className="w-3.5 h-3.5 text-amber-500" />
                      <span>{temperatureSticker}</span>
                    </div>
                  )}
                  {hashtagSticker && (
                    <div className="px-3 py-1 rounded-full bg-gradient-to-r from-purple-600 to-pink-600 text-white font-extrabold text-xs shadow-xl flex items-center gap-1">
                      <Hash className="w-3 h-3" />
                      <span>{hashtagSticker.replace(/^#/, '')}</span>
                    </div>
                  )}
                  {addYoursPrompt && (
                    <div className="px-3.5 py-1.5 rounded-2xl bg-black/85 border border-white/25 text-white text-xs font-bold shadow-xl flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{addYoursPrompt}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Location, Mention & Link Pills */}
              {(locationSticker || mentionSticker || actionLink) && (
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
                  {locationSticker && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-black text-[11px] font-bold shadow-md">
                      <MapPin className="w-3 h-3 text-rose-500" />
                      {locationSticker}
                    </span>
                  )}
                  {mentionSticker && (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-black/85 text-white border border-white/25 text-[11px] font-bold shadow-md">
                      <AtSign className="w-3 h-3 text-amber-400" />
                      {mentionSticker.replace(/^@/, '')}
                    </span>
                  )}
                  {actionLink && (
                    <span className="inline-flex items-center gap-1 px-3.5 py-1 rounded-full bg-white text-blue-600 text-[11px] font-bold shadow-md">
                      <Link2 className="w-3 h-3" />
                      {actionLinkTitle}
                    </span>
                  )}
                </div>
              )}

              {/* Primary Story Text */}
              {(text || activeTool === 'text') && (
                <div
                  className={`pointer-events-auto max-w-[92%] break-words ${currentFontCss} ${getTextBgClass()}`}
                  style={{
                    color:
                      textBgStyle === 'solid-white'
                        ? '#000000'
                        : textBgStyle === 'solid-black'
                        ? '#FFFFFF'
                        : textColor,
                    fontSize: `${textSize}px`,
                    textAlign
                  }}
                >
                  {text || 'Tap right panel to type...'}
                </div>
              )}

              {/* Multi-Text Additional Layers */}
              {textLayers.map((layer) => (
                <div
                  key={layer.id}
                  onClick={() => {
                    setActiveTextLayerId(layer.id);
                    setActiveTool('text');
                  }}
                  className={`pointer-events-auto max-w-[90%] break-words cursor-pointer transition ${
                    FONT_STYLES.find(f => f.id === layer.fontStyle)?.className || 'font-sans font-bold'
                  } ${getTextBgClass(layer.textBgStyle)} ${
                    activeTextLayerId === layer.id ? 'ring-2 ring-white scale-105' : ''
                  }`}
                  style={{
                    color:
                      layer.textBgStyle === 'solid-white'
                        ? '#000000'
                        : layer.textBgStyle === 'solid-black'
                        ? '#FFFFFF'
                        : layer.textColor || '#FFFFFF',
                    fontSize: `${layer.textSize || 22}px`,
                    textAlign: layer.textAlign || 'center'
                  }}
                >
                  {layer.text}
                </div>
              ))}

              {/* Interactive Poll Sticker Preview */}
              {pollQuestion && (
                <div className="pointer-events-auto w-64 rounded-2xl bg-white text-black p-3.5 shadow-2xl border border-zinc-200 text-center space-y-2">
                  <p className="text-xs font-black uppercase tracking-wide text-zinc-900">
                    {pollQuestion}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="py-2 px-2 rounded-xl bg-zinc-100 font-bold text-xs text-zinc-900">
                      {pollOpt1 || 'YES 🔥'}
                    </div>
                    <div className="py-2 px-2 rounded-xl bg-zinc-100 font-bold text-xs text-zinc-900">
                      {pollOpt2 || 'NO 👀'}
                    </div>
                  </div>
                </div>
              )}

              {/* Interactive Quiz Sticker Preview */}
              {quizQuestion && (
                <div className="pointer-events-auto w-64 rounded-2xl bg-white text-black p-3.5 shadow-2xl border border-zinc-200 space-y-2">
                  <div className="flex items-center gap-1.5 text-purple-600 font-bold text-[10px] uppercase tracking-wider">
                    <span>🎯 QUIZ</span>
                  </div>
                  <p className="text-xs font-black text-zinc-900">{quizQuestion}</p>
                  <div className="space-y-1.5">
                    {quizOptions.slice(0, 4).map((opt, idx) => (
                      <div
                        key={idx}
                        className={`py-1.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-between border ${
                          idx === quizCorrectIdx
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-400'
                            : 'bg-zinc-100 text-zinc-800 border-zinc-200'
                        }`}
                      >
                        <span>{opt}</span>
                        {idx === quizCorrectIdx && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Question Box ("Ask me a question") Preview */}
              {questionPrompt && (
                <div className="pointer-events-auto w-64 rounded-2xl bg-zinc-950/90 text-white p-3.5 shadow-2xl border border-white/20 text-center space-y-2 backdrop-blur-md">
                  <p className="text-xs font-bold">{questionPrompt}</p>
                  <div className="w-full py-2 px-3 rounded-xl bg-white/15 text-[11px] text-zinc-300">
                    Type something...
                  </div>
                </div>
              )}

              {/* Emoji Slider Sticker Preview */}
              {emojiSliderQuestion && (
                <div className="pointer-events-auto w-60 rounded-2xl bg-white text-black p-3 shadow-2xl space-y-2 text-center">
                  <p className="text-xs font-bold">{emojiSliderQuestion}</p>
                  <div className="relative h-3 bg-zinc-200 rounded-full flex items-center">
                    <div className="w-3/4 h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500" />
                    <span className="text-2xl -ml-2 drop-shadow">{emojiSliderEmoji}</span>
                  </div>
                </div>
              )}

              {/* Countdown Sticker Preview */}
              {countdownTitle && (
                <div className="pointer-events-auto w-56 rounded-2xl bg-black/90 text-white border border-white/25 p-3 shadow-2xl text-center">
                  <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-amber-400 font-bold">
                    <Clock className="w-3 h-3" />
                    <span>Countdown</span>
                  </div>
                  <p className="text-xs font-bold mt-0.5">{countdownTitle}</p>
                  <p className="text-[11px] font-mono text-zinc-300 mt-1">{countdownTime}</p>
                </div>
              )}

              {/* Floating Emoji Stickers */}
              {floatingStickers.map((stk) => (
                <button
                  key={stk.id}
                  type="button"
                  onClick={() => removeFloatingSticker(stk.id)}
                  style={{ left: `${stk.x}%`, top: `${stk.y}%` }}
                  className="pointer-events-auto absolute text-3xl hover:scale-125 transition drop-shadow-xl"
                  title="Tap to remove sticker"
                >
                  {stk.content}
                </button>
              ))}
            </div>

            {/* Bottom Story Share Bar ("Your Story" vs "Close Friends") */}
            <div className="relative z-20 p-3 bg-gradient-to-t from-black/95 via-black/70 to-transparent flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handlePublishStory('everyone')}
                className="flex-1 py-2.5 px-3 rounded-full bg-zinc-900/90 hover:bg-zinc-800 text-white border border-white/15 flex items-center justify-center gap-2 text-xs font-bold transition shadow-lg active:scale-98"
              >
                <img
                  src={
                    currentUser?.photoURL ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
                  }
                  alt="Your Story"
                  className="w-5 h-5 rounded-full object-cover"
                />
                <span>Your Story</span>
              </button>

              <button
                type="button"
                onClick={() => handlePublishStory('close_friends')}
                className="flex-1 py-2.5 px-3 rounded-full bg-zinc-900/90 hover:bg-zinc-800 text-white border border-emerald-500/40 flex items-center justify-center gap-1.5 text-xs font-bold transition shadow-lg active:scale-98"
              >
                <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                  <Star className="w-3 h-3 fill-current" />
                </span>
                <span>Close Friends</span>
              </button>

              <button
                type="button"
                onClick={() => handlePublishStory('everyone')}
                className="w-10 h-10 rounded-full bg-white text-black hover:bg-zinc-200 flex items-center justify-center shrink-0 shadow-lg active:scale-95"
                title="Share Story Now"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* RIGHT PANEL: Complete Story Customization Studio     */}
        {/* ======================================================== */}
        <div className="w-full md:w-[380px] bg-white dark:bg-[#111115] border-t md:border-t-0 md:border-l border-zinc-200 dark:border-zinc-800 flex flex-col h-[52%] md:h-full">
          {/* Studio Tab Bar */}
          <div className="p-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
            {(
              [
                { id: 'text', label: 'Aa Text', icon: Type },
                { id: 'stickers', label: 'Stickers', icon: Smile },
                { id: 'draw', label: 'Draw', icon: PenTool },
                { id: 'filters', label: 'Filters', icon: Sparkles },
                { id: 'media', label: 'Media', icon: Upload },
                { id: 'adjust', label: 'Crop', icon: Move }
              ] as const
            ).map(tab => {
              const Icon = tab.icon;
              const active = activeTool === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTool(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 shrink-0 transition ${
                    active
                      ? 'bg-black text-white dark:bg-white dark:text-black shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-black dark:hover:text-white bg-zinc-100 dark:bg-zinc-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Tab Inspector Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* 1. TEXT STUDIO (Aa) */}
            {activeTool === 'text' && (
              <div className="space-y-4 animate-in fade-in">
                {activeTextLayerId ? (
                  <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-900 dark:text-white">
                        Editing Extra Text Layer
                      </span>
                      <button
                        type="button"
                        onClick={() => removeTextLayer(activeTextLayerId)}
                        className="text-rose-500 hover:text-rose-600 text-xs font-bold flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={textLayers.find(l => l.id === activeTextLayerId)?.text || ''}
                      onChange={(e) => updateActiveTextLayer({ text: e.target.value })}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => setActiveTextLayerId(null)}
                      className="text-[11px] font-bold text-zinc-500 hover:underline"
                    >
                      ← Back to Primary Text
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                        Primary Story Caption
                      </label>
                      <button
                        type="button"
                        onClick={addExtraTextLayer}
                        className="text-xs font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1 hover:underline"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Extra Text Layer</span>
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Type your story caption..."
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800 rounded-2xl text-zinc-950 dark:text-white focus:outline-none focus:border-black dark:focus:border-white resize-none"
                    />
                  </div>
                )}

                {/* 8 Editorial Typography Fonts */}
                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Editorial Typography Fonts (8 Styles)
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {FONT_STYLES.map(f => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          if (activeTextLayerId) updateActiveTextLayer({ fontStyle: f.id });
                          else setFontStyle(f.id);
                        }}
                        className={`py-2 px-1.5 rounded-xl text-center text-[11px] border transition ${
                          (activeTextLayerId
                            ? textLayers.find(l => l.id === activeTextLayerId)?.fontStyle === f.id
                            : fontStyle === f.id)
                            ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white font-bold shadow-sm'
                            : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Alignment & Highlight Pill */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      Alignment & Box Pill
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setTextAlign(
                            textAlign === 'left' ? 'center' : textAlign === 'center' ? 'right' : 'left'
                          )
                        }
                        className="btn-secondary !px-3 !py-1.5"
                      >
                        {textAlign === 'left' && <AlignLeft className="w-3.5 h-3.5" />}
                        {textAlign === 'center' && <AlignCenter className="w-3.5 h-3.5" />}
                        {textAlign === 'right' && <AlignRight className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const order: StoryTextBgStyle[] = ['none', 'solid-black', 'solid-white', 'glass'];
                          const next = order[(order.indexOf(textBgStyle) + 1) % order.length];
                          setTextBgStyle(next);
                        }}
                        className="btn-secondary !px-2.5 !py-1.5 !text-xs font-mono font-bold"
                      >
                        [A] {textBgStyle}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      Vertical Position
                    </label>
                    <div className="segmented-track">
                      {(['top', 'center', 'bottom'] as const).map(pos => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => setTextPosition(pos)}
                          className={`segmented-tab flex-1 !px-2 !py-1 capitalize ${
                            textPosition === pos ? 'segmented-tab-active' : ''
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Text Size Slider */}
                <div>
                  <div className="flex justify-between text-xs font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                    <span>Text Size</span>
                    <span className="font-mono">{textSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={48}
                    value={textSize}
                    onChange={(e) => setTextSize(Number(e.target.value))}
                    className="w-full accent-black dark:accent-white"
                  />
                </div>

                {/* 16-Color Palette */}
                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Studio Color Palette
                  </label>
                  <div className="grid grid-cols-8 gap-1.5">
                    {TEXT_COLORS.map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setTextColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-7 h-7 rounded-full border border-zinc-400 transition ${
                          textColor === c ? 'ring-2 ring-black dark:ring-white scale-110 shadow-md' : ''
                        }`}
                        title={c}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 2. STICKERS DRAWER (ALL INTERACTIVE STICKERS) */}
            {activeTool === 'stickers' && (
              <div className="space-y-4 animate-in fade-in">
                {/* Sticker Drawer Sub-Tabs */}
                <div className="segmented-track">
                  {(['all', 'interactive', 'music', 'emojis'] as const).map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setStickerDrawerTab(t)}
                      className={`segmented-tab flex-1 capitalize ${
                        stickerDrawerTab === t ? 'segmented-tab-active' : ''
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {/* MUSIC STICKERS & AUDIO SYNTHESIZER */}
                {(stickerDrawerTab === 'all' || stickerDrawerTab === 'music') && (
                  <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-bold text-xs text-zinc-900 dark:text-white">
                        <Music className="w-4 h-4 text-rose-500" />
                        <span>Music Library & Audio</span>
                      </div>
                      {musicSticker && (
                        <button
                          type="button"
                          onClick={() => {
                            setMusicSticker('');
                            storyAudio.stopStoryMusic();
                          }}
                          className="text-[11px] font-bold text-rose-500 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5 max-h-48 overflow-y-auto no-scrollbar">
                      {MUSIC_TRACKS.map(t => {
                        const tag = `${t.artist} · ${t.title}`;
                        const isSelected = musicSticker === tag;
                        return (
                          <div
                            key={t.id}
                            onClick={() => handleSelectMusic(t.title, t.artist)}
                            className={`p-2 rounded-xl flex items-center justify-between cursor-pointer border transition ${
                              isSelected
                                ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                                : 'bg-white dark:bg-black/50 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50'
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <p className="text-xs font-bold truncate">{t.title}</p>
                              <p className="text-[10px] opacity-75 truncate">{t.artist} · {t.genre}</p>
                            </div>
                            <div className="flex items-center gap-1">
                              {isSelected && (
                                <div className="flex items-center gap-0.5 mr-1">
                                  <span className="w-1 h-3 bg-rose-500 rounded-full animate-bounce" />
                                  <span className="w-1 h-4 bg-amber-400 rounded-full animate-bounce delay-75" />
                                  <span className="w-1 h-2 bg-pink-500 rounded-full animate-bounce delay-150" />
                                </div>
                              )}
                              <span className="text-xs font-bold">{isSelected ? '✓ Added' : '+ Add'}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* INTERACTIVE STICKERS: Poll, Quiz, Question Box, Countdown, Slider */}
                {(stickerDrawerTab === 'all' || stickerDrawerTab === 'interactive') && (
                  <div className="space-y-3">
                    {/* Poll */}
                    <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                        <BarChart2 className="w-4 h-4 text-emerald-500" />
                        <span>📊 Poll Sticker</span>
                      </div>
                      <input
                        type="text"
                        placeholder="Ask a question..."
                        value={pollQuestion}
                        onChange={(e) => setPollQuestion(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800"
                      />
                      {pollQuestion && (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={pollOpt1}
                            onChange={(e) => setPollOpt1(e.target.value)}
                            placeholder="Choice 1"
                            className="px-2.5 py-1 text-xs rounded-xl bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800"
                          />
                          <input
                            type="text"
                            value={pollOpt2}
                            onChange={(e) => setPollOpt2(e.target.value)}
                            placeholder="Choice 2"
                            className="px-2.5 py-1 text-xs rounded-xl bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800"
                          />
                        </div>
                      )}
                    </div>

                    {/* Quiz */}
                    <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                        <Check className="w-4 h-4 text-purple-500" />
                        <span>🎯 Quiz Sticker (Tap option to mark correct)</span>
                      </div>
                      <input
                        type="text"
                        placeholder="Quiz question..."
                        value={quizQuestion}
                        onChange={(e) => setQuizQuestion(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800"
                      />
                      {quizQuestion && (
                        <div className="space-y-1.5">
                          {quizOptions.map((opt, idx) => (
                            <div key={idx} className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setQuizCorrectIdx(idx)}
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border transition ${
                                  idx === quizCorrectIdx
                                    ? 'bg-emerald-500 text-white border-emerald-500'
                                    : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                                }`}
                                title="Click to set as correct answer"
                              >
                                {idx === quizCorrectIdx ? '✓' : String.fromCharCode(65 + idx)}
                              </button>
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) => {
                                  const updated = [...quizOptions];
                                  updated[idx] = e.target.value;
                                  setQuizOptions(updated);
                                }}
                                className="flex-1 px-2.5 py-1 text-xs rounded-xl bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Question Box ("Ask me anything") */}
                    <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                        <HelpCircle className="w-4 h-4 text-blue-500" />
                        <span>❓ Question Prompt Box</span>
                      </div>
                      <input
                        type="text"
                        placeholder="e.g. Ask me anything!"
                        value={questionPrompt}
                        onChange={(e) => setQuestionPrompt(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800"
                      />
                    </div>

                    {/* Emoji Slider */}
                    <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                        <span className="text-base">{emojiSliderEmoji}</span>
                        <span>Emoji Slider</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={emojiSliderEmoji}
                          onChange={(e) => setEmojiSliderEmoji(e.target.value)}
                          className="px-2 py-1 text-sm bg-white dark:bg-black rounded-xl border border-zinc-200 dark:border-zinc-800"
                        >
                          {['🔥', '😍', '😂', '🚀', '❤️', '👏', '💯', '👑'].map(em => (
                            <option key={em} value={em}>{em}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="e.g. Rate this look!"
                          value={emojiSliderQuestion}
                          onChange={(e) => setEmojiSliderQuestion(e.target.value)}
                          className="flex-1 px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800"
                        />
                      </div>
                    </div>

                    {/* Countdown */}
                    <div className="p-3 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-white">
                        <Clock className="w-4 h-4 text-amber-500" />
                        <span>⏳ Countdown Sticker</span>
                      </div>
                      <input
                        type="text"
                        placeholder="Event title (e.g. Birthday Party, Album Drop)"
                        value={countdownTitle}
                        onChange={(e) => setCountdownTitle(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800"
                      />
                      {countdownTitle && (
                        <input
                          type="text"
                          placeholder="Date / Time (e.g. Tomorrow · 8:00 PM)"
                          value={countdownTime}
                          onChange={(e) => setCountdownTime(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-black border border-zinc-200 dark:border-zinc-800"
                        />
                      )}
                    </div>
                  </div>
                )}

                {/* LOCATION, MENTION, LINK, TIME, TEMPERATURE */}
                {(stickerDrawerTab === 'all' || stickerDrawerTab === 'interactive') && (
                  <div className="space-y-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
                    {/* Location */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                        <input
                          type="text"
                          placeholder="📍 Location (e.g. Soho, New York)"
                          value={locationSticker}
                          onChange={(e) => setLocationSticker(e.target.value)}
                          className="flex-1 px-3 py-1.5 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {TRENDING_LOCATIONS.slice(0, 6).map(loc => (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => setLocationSticker(locationSticker === loc ? '' : loc)}
                            className={`px-2 py-0.5 rounded-full text-[10px] border ${
                              locationSticker === loc
                                ? 'bg-black text-white dark:bg-white dark:text-black font-bold'
                                : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                            }`}
                          >
                            {loc}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Mention */}
                    <div className="flex items-center gap-2">
                      <AtSign className="w-4 h-4 text-amber-500 shrink-0" />
                      <input
                        type="text"
                        placeholder="@Mention contact"
                        value={mentionSticker}
                        onChange={(e) => setMentionSticker(e.target.value)}
                        list="story-mentions-list"
                        className="flex-1 px-3 py-1.5 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800"
                      />
                      <datalist id="story-mentions-list">
                        {availableUsers.filter(u => Boolean(u && u.uid)).map(u => (
                          <option
                            key={u.uid}
                            value={`@${u?.username || (u?.displayName || 'user').toLowerCase().replace(/\s+/g, '_')}`}
                          />
                        ))}
                      </datalist>
                    </div>

                    {/* Link */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Link2 className="w-4 h-4 text-blue-500 shrink-0" />
                        <input
                          type="url"
                          placeholder="🔗 Link URL (https://...)"
                          value={actionLink}
                          onChange={(e) => setActionLink(e.target.value)}
                          className="flex-1 px-3 py-1.5 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800"
                        />
                      </div>
                      {actionLink && (
                        <input
                          type="text"
                          placeholder="Custom sticker button text"
                          value={actionLinkTitle}
                          onChange={(e) => setActionLinkTitle(e.target.value)}
                          className="w-full px-3 py-1 text-xs rounded-full bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800"
                        />
                      )}
                    </div>

                    {/* Time & Weather */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                          setTimeSticker(timeSticker ? '' : now);
                        }}
                        className={`py-2 px-3 rounded-2xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                          timeSticker
                            ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                            : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>{timeSticker ? `⏰ ${timeSticker}` : '+ Time Sticker'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTemperatureSticker(temperatureSticker ? '' : '76°F ☀️');
                        }}
                        className={`py-2 px-3 rounded-2xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                          temperatureSticker
                            ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white'
                            : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        <span>{temperatureSticker ? `🌡️ ${temperatureSticker}` : '+ Weather'}</span>
                      </button>
                    </div>

                    {/* Hashtag & Add Yours */}
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="#Hashtag"
                        value={hashtagSticker}
                        onChange={(e) => setHashtagSticker(e.target.value)}
                        className="px-3 py-1.5 text-xs rounded-2xl bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800"
                      />
                      <input
                        type="text"
                        placeholder="💖 Add Yours prompt"
                        value={addYoursPrompt}
                        onChange={(e) => setAddYoursPrompt(e.target.value)}
                        className="px-3 py-1.5 text-xs rounded-2xl bg-zinc-100 dark:bg-black border border-zinc-200 dark:border-zinc-800"
                      />
                    </div>
                  </div>
                )}

                {/* FLOATING EMOJIS */}
                {(stickerDrawerTab === 'all' || stickerDrawerTab === 'emojis') && (
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Tap Emoji to Place on Canvas
                    </label>
                    <div className="grid grid-cols-6 gap-1.5">
                      {QUICK_EMOJIS.map(em => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => addFloatingEmoji(em)}
                          className="h-10 rounded-xl bg-zinc-100 dark:bg-zinc-900 hover:scale-115 flex items-center justify-center text-xl transition"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. FREEHAND DOODLE & NEON BRUSH STUDIO */}
            {activeTool === 'draw' && (
              <div className="space-y-4 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-900 dark:text-white">
                    Drawing Brush Mode
                  </span>
                  {hasDrawing && (
                    <button
                      type="button"
                      onClick={undoLastStroke}
                      className="text-xs font-bold text-blue-500 hover:underline flex items-center gap-1"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span>Undo Stroke</span>
                    </button>
                  )}
                </div>

                {/* 4 Brush Styles */}
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'pen', label: 'Fine Pen' },
                      { id: 'neon', label: 'Neon Glow' },
                      { id: 'highlighter', label: 'Highlighter' },
                      { id: 'eraser', label: 'Eraser' }
                    ] as const
                  ).map(b => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBrushMode(b.id)}
                      className={`py-2 px-1 rounded-xl text-center text-[11px] font-bold border transition ${
                        brushMode === b.id
                          ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white shadow-sm'
                          : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>

                {/* Brush Width Slider */}
                <div>
                  <div className="flex justify-between text-xs font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                    <span>Brush Thickness</span>
                    <span className="font-mono">{brushSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={26}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="w-full accent-black dark:accent-white"
                  />
                </div>

                {/* Brush Color Swatches */}
                {brushMode !== 'eraser' && (
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      Ink Color
                    </label>
                    <div className="grid grid-cols-8 gap-1.5">
                      {TEXT_COLORS.map(c => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setBrushColor(c)}
                          style={{ backgroundColor: c }}
                          className={`w-7 h-7 rounded-full border border-zinc-400 transition ${
                            brushColor === c ? 'ring-2 ring-black dark:ring-white scale-110 shadow-md' : ''
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={clearDrawing}
                  className="w-full btn-danger !text-xs !py-2.5 flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Entire Canvas Drawing</span>
                </button>
              </div>
            )}

            {/* 4. VISUAL FILTERS & CINEMATIC FX */}
            {activeTool === 'filters' && (
              <div className="space-y-4 animate-in fade-in">
                {/* Special FX Toggles */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSparklesEffect(!sparklesEffect)}
                    className={`py-2 px-3 rounded-2xl text-xs font-bold border flex items-center justify-center gap-1.5 transition ${
                      sparklesEffect
                        ? 'bg-amber-400 text-black border-amber-400 shadow-md'
                        : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>✨ KiraKira Sparkles</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVignetteEffect(!vignetteEffect)}
                    className={`py-2 px-3 rounded-2xl text-xs font-bold border flex items-center justify-center gap-1.5 transition ${
                      vignetteEffect
                        ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white shadow-md'
                        : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                    }`}
                  >
                    <span>🎬 Cinema Vignette</span>
                  </button>
                </div>

                <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300">
                  Studio Color Grade Filters (10 Styles)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {STORY_FILTERS.map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFilter(f.id)}
                      className={`p-2.5 rounded-2xl border text-left flex items-center justify-between transition ${
                        selectedFilter === f.id
                          ? 'bg-black text-white dark:bg-white dark:text-black border-black dark:border-white font-bold shadow-sm'
                          : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      <span className="text-xs">{f.name}</span>
                      <Sparkles className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 5. MEDIA & CAMERA */}
            {activeTool === 'media' && (
              <div className="space-y-4 animate-in fade-in">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-primary !py-2.5 flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Photo / Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startCamera('user')}
                    className="btn-secondary !py-2.5 flex items-center justify-center gap-1.5"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Live Camera</span>
                  </button>
                </div>

                {/* Canvas Gradients */}
                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Background Gradient Canvas
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {GRADIENT_PRESETS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => {
                          setPhotoUrl('');
                          setSelectedGradient(p.val);
                        }}
                        className={`h-11 rounded-2xl bg-gradient-to-br ${p.val} border border-zinc-700 flex items-center justify-center text-[10px] font-bold text-white shadow-xs ${
                          !photoUrl && selectedGradient === p.val
                            ? 'ring-2 ring-black dark:ring-white scale-[1.02]'
                            : 'opacity-85 hover:opacity-100'
                        }`}
                      >
                        {p.name.split(' ')[1]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Templates */}
                <div>
                  <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                    Curated Backdrops & Templates
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {PHOTO_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => {
                          setPhotoUrl(tpl.url);
                          setMediaType('image');
                          resetPhotoAdjustments();
                          setActiveTool('adjust');
                        }}
                        className="relative h-20 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 group"
                      >
                        <img
                          src={tpl.url}
                          alt={tpl.label}
                          className="w-full h-full object-cover group-hover:scale-105 transition"
                        />
                        <span className="absolute bottom-1 left-2 text-[10px] font-bold text-white drop-shadow">
                          {tpl.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 6. PHOTO / VIDEO ADJUST & CROP */}
            {activeTool === 'adjust' && (
              <div className="space-y-4 animate-in fade-in">
                {!photoUrl ? (
                  <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-900 text-center space-y-3">
                    <p className="text-xs text-zinc-500">
                      No media selected yet. Upload an image or video to crop, pan, scale, or rotate.
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full btn-primary"
                    >
                      Upload Media
                    </button>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex justify-between items-center text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                        <span>Zoom / Scale</span>
                        <span className="font-mono">{photoScale.toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={3}
                        step={0.05}
                        value={photoScale}
                        onChange={(e) => setPhotoScale(Number(e.target.value))}
                        className="w-full accent-black dark:accent-white"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                        <span>Horizontal Pan</span>
                        <span className="font-mono">{photoPanX}px</span>
                      </div>
                      <input
                        type="range"
                        min={-200}
                        max={200}
                        value={photoPanX}
                        onChange={(e) => setPhotoPanX(Number(e.target.value))}
                        className="w-full accent-black dark:accent-white"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                        <span>Vertical Pan</span>
                        <span className="font-mono">{photoPanY}px</span>
                      </div>
                      <input
                        type="range"
                        min={-300}
                        max={300}
                        value={photoPanY}
                        onChange={(e) => setPhotoPanY(Number(e.target.value))}
                        className="w-full accent-black dark:accent-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPhotoRotation(prev => (prev + 90) % 360)}
                        className="btn-secondary !text-xs !py-2.5 flex items-center justify-center gap-1.5"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Rotate 90° ({photoRotation}°)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoFlipped(!photoFlipped)}
                        className={`btn-secondary !text-xs !py-2.5 flex items-center justify-center gap-1.5 ${
                          photoFlipped ? '!bg-black !text-white dark:!bg-white dark:!text-black' : ''
                        }`}
                      >
                        <FlipHorizontal className="w-3.5 h-3.5" />
                        <span>{photoFlipped ? 'Flipped' : 'Flip Horiz'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={resetPhotoAdjustments}
                      className="w-full btn-secondary !text-xs !py-2 flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Position & Scale</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
