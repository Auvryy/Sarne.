export const TOPICS = ['Design', 'Tooling', 'Security', 'Systems', 'Notes'] as const;

export type Topic = (typeof TOPICS)[number];

export const TOPIC_DESCRIPTIONS: Record<Topic, string> = {
  Design: 'Interfaces, small visual experiments, and web apps built to feel calm and clear.',
  Tooling: 'Terminal apps and everyday utilities that make coding faster and simpler.',
  Security: 'Local-first tools for keeping code, files, and AI agents inside safe limits.',
  Systems: 'Full-stack apps, maps, and mobile platforms built for real everyday use.',
  Notes: 'Short updates on how I build, learn, and put this journal together.',
};

export const SITE = {
  name: 'Sarne',
  tagline: 'Notes on projects I build, things I learn, and how they turn out.',
  description:
    'Sarne — the personal journal of Andy Sarne covering web design, terminal tooling, security tools, and full-stack builds.',
  copyright: '© 2026 Andy Sarne',
  author: {
    name: 'Andy Sarne',
    role: 'Developer & Builder',
    avatar: '/images/author-avatar.jpg',
    bio: 'I am Andy Gabriel Sarne (@Auvryy), an IT student from Laguna, Philippines. I build web apps, mobile platforms, and terminal tools on Arch Linux and Neovim.',
    location: 'Laguna, Philippines',
    email: 'https://github.com/Auvryy',
  },
} as const;

export function topicToSlug(topic: Topic): string {
  return topic.toLowerCase();
}

export function slugToTopic(slug: string): Topic | undefined {
  return TOPICS.find((t) => t.toLowerCase() === slug.toLowerCase());
}
