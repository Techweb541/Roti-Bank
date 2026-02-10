
export interface UserData {
  name: string;
  email: string;
  cnic: string;
  phone: string;
  address: string;
  program: string;
  idNumber: string;
  idImage?: string;
  registrationDate: string;
  isAdmin?: boolean;
}

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export interface SocialIntegration {
  platform: 'whatsapp' | 'facebook' | 'instagram';
  status: 'connected' | 'disconnected';
  apiKey?: string;
  pageId?: string;
  phoneNumberId?: string;
}

export enum AppState {
  WELCOME = 'WELCOME',
  REGISTRATION = 'REGISTRATION',
  DASHBOARD = 'DASHBOARD',
  SUPPORT = 'SUPPORT',
  FAQ_MANAGE = 'FAQ_MANAGE',
  INTEGRATIONS = 'INTEGRATIONS'
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: Array<{ web: { uri: string; title: string } }>;
}

export const PROGRAMS = [
  "Web & Mobile App Development",
  "Artificial Intelligence & Chatbots",
  "Graphic Design & Video Editing",
  "Freelancing & Digital Marketing",
  "Cyber Security",
  "Cloud Computing"
];

export const DEFAULT_FAQS: FAQItem[] = [
  { id: '1', question: "What is the total duration of the courses?", answer: "Most of our professional IT courses range from 6 to 12 months, depending on the complexity of the program." },
  { id: '2', question: "Is there any age limit to apply?", answer: "We believe in education for all. There is no strict age limit, though most programs require basic computer literacy." },
  { id: '3', question: "Are certificates recognized internationally?", answer: "Yes, our alumni work in top global firms and use their portfolios to secure remote freelance work worldwide." },
  { id: '4', question: "Can I take multiple courses simultaneously?", answer: "To ensure quality learning, we recommend focusing on one major program at a time." }
];
