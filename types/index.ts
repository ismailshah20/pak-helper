export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt?: Date;
}

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  description: string;
  salary?: string;
  url?: string;
  postedAt?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  phone?: string;
  skills: string[];
  experience: string[];
  education: string[];
}
