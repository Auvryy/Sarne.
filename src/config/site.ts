export const TOPICS = ['Design', 'Tooling', 'Security', 'Systems', 'Notes'] as const;

export type Topic = (typeof TOPICS)[number];

export const TOPIC_DESCRIPTIONS: Record<Topic, string> = {
  Design: 'Websites, UI tools, and frontend projects.',
  Tooling: 'Terminal apps and utilities for everyday coding.',
  Security: 'Local tools for checking and limiting what coding tools can access.',
  Systems: 'Full-stack web and mobile apps built for real workflows.',
  Notes: 'Short updates about projects and how this blog works.',
};

export const SITE = {
  name: 'Sarne',
  tagline: 'Notes on projects I build and how they work.',
  description:
    'Sarne — personal blog of Andy Sarne covering web apps, terminal tools, security tools, and software projects.',
  copyright: '© 2026 Andy Sarne',
  author: {
    name: 'Andy Sarne',
    role: 'Software Developer',
    avatar: '/images/author-avatar.jpg?v=3',
    bio: 'I am Andy Sarne (@Auvryy), a software developer from the Philippines. I build web apps, mobile apps, and developer tools.',
    location: 'Philippines',
    email: 'https://github.com/Auvryy',
  },
} as const;

export function topicToSlug(topic: Topic): string {
  return topic.toLowerCase();
}

export function slugToTopic(slug: string): Topic | undefined {
  return TOPICS.find((t) => t.toLowerCase() === slug.toLowerCase());
}
