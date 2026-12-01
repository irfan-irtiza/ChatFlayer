import { type FirebaseApp } from 'firebase/app';
import { type Firestore } from 'firebase/firestore';
import { db, app } from './config';

/**
 * Exact Firebase Configuration for IRFAN - Global Chat
 * Target project: my-first-chat-e6137
 * Unaltered database path and collections: rooms, messages, presence, typing
 */
export const ORIGINAL_GLOBAL_CHAT_CONFIG = {
  apiKey: "AIzaSyDN5FVS2SCMH3C0m440KGKtAyttZCEKIA4",
  authDomain: "my-first-chat-e6137.firebaseapp.com",
  projectId: "my-first-chat-e6137",
  storageBucket: "my-first-chat-e6137.firebasestorage.app",
  messagingSenderId: "284622815190",
  appId: "1:284622815190:web:6547c331763db9b72a6e77",
  measurementId: "G-V23TWLQLQF"
};

export const globalChatApp: FirebaseApp = app;
export const globalChatDb: Firestore = db;

export interface GlobalChatRoom {
  id: string;
  name: string;
  isPrivate?: boolean;
  password?: string;
  createdBy?: string;
  createdAt?: any;
  isInbox?: boolean;
  participants?: string[];
}

export interface GlobalChatMessage {
  id: string;
  room: string;
  sender: string;
  text?: string;
  image?: string;
  audio?: string;
  isCall?: boolean;
  replyTo?: {
    id: string;
    sender: string;
    text: string;
  };
  createdAt?: any;
  editedAt?: any;
  reactions?: Record<string, string[]>;
}
