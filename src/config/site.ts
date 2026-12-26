export const TOPICS = ['Design', 'Travel', 'Photography', 'Culture', 'Lifestyle'] as const;

export type Topic = (typeof TOPICS)[number];

export const TOPIC_DESCRIPTIONS: Record<Topic, string> = {
  Design: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit sed do eiusmod tempor incididunt.',
  Travel: 'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea.',
  Photography: 'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat.',
  Culture: 'Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit.',
  Lifestyle: 'Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque.',
};

export const SITE = {
  name: 'Sarne',
  tagline: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
  description:
    'Sarne — a quiet single-author editorial journal exploring design, travel, photography, culture, and everyday rhythms.',
  copyright: '© 2026 Sarne',
  author: {
    name: 'Sarne',
    role: 'Writer & Photographer',
    avatar: '/images/placeholder-author.svg',
    bio: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.',
    location: 'Manila & Elsewhere',
    email: 'hello@sarne.example',
  },
} as const;

export function topicToSlug(topic: Topic): string {
  return topic.toLowerCase();
}

export function slugToTopic(slug: string): Topic | undefined {
  return TOPICS.find((t) => t.toLowerCase() === slug.toLowerCase());
}
