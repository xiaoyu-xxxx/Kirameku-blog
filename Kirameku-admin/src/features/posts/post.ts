export type Post = {
  id: number
  title: string
  slug: string
  description: string
  cover: string
  category: string
  tags: string[]
  status: string
  is_pinned: boolean
  views: number
  likes: number
  word_count: number
  reading_time: number
  published_at: string | null
  updated_at: string
}

export const postStatus: Record<string, string> = {
  published: "已发布",
  draft: "草稿",
  archived: "已归档",
}
