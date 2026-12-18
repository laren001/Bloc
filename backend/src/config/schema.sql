-- Bloc v1 schema
-- Run this in the Supabase SQL editor after creating your project.
-- Supabase's built-in auth.users table handles login/signup — these tables extend it.
 
-- Profiles (extends auth.users with app-specific fields)
create table if not existsprofiles (
  id uuid references auth.users on delete cascade primary key,
  username text unique not null,
  phone text unique,
  display_name text,
  avatar_url text,
  bio text,
  created_at timestamptz default now()
);
 
-- Follows
create table if not existsfollows (
  follower_id uuid references profiles(id) on delete cascade,
  following_id uuid references profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (follower_id, following_id)
);
 
-- Posts (photos only in v1)
create table if not existsposts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  image_url text not null,
  caption text,
  location text,
  created_at timestamptz default now()
);
 
-- Likes
create table if not existslikes (
  user_id uuid references profiles(id) on delete cascade,
  post_id uuid references posts(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, post_id)
);
 
-- Comments
create table if not existscomments (
  id uuid default gen_random_uuid() primary key,
  post_id uuid references posts(id) on delete cascade not null,
  user_id uuid references profiles(id) on delete cascade not null,
  content text not null,
  created_at timestamptz default now()
);
 
-- Stories (24hr expiry, photo only, with location/event tagging)
create table if not existsstories (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  image_url text not null,
  location text,
  event_tag text,
  created_at timestamptz default now(),
  expires_at timestamptz default (now() + interval '24 hours')
);
 
-- Direct messages
create table if not existsmessages (
  id uuid default gen_random_uuid() primary key,
  sender_id uuid references profiles(id) on delete cascade not null,
  recipient_id uuid references profiles(id) on delete cascade not null,
  content text not null,
  read boolean default false,
  created_at timestamptz default now()
);
 
-- Indexes for common queries
create index if not existsidx_posts_user on posts(user_id);
create index if not existsidx_posts_created on posts(created_at desc);
create index if not existsidx_stories_expires on stories(expires_at);
create index if not existsidx_stories_user on stories(user_id);
create index if not existsidx_messages_conversation on messages(sender_id, recipient_id);
 
-- Row Level Security (RLS) — enable and add basic policies
alter table profiles enable row level security;
alter table posts enable row level security;
alter table stories enable row level security;
alter table messages enable row level security;
alter table likes enable row level security;
alter table comments enable row level security;
alter table follows enable row level security;
 
-- Everyone can read profiles and posts (public app)
drop policy if exists "Public profiles are viewable by everyone" on profiles;
create policy "Public profiles are viewable by everyone" on profiles for select using (true);
drop policy if exists "Public posts are viewable by everyone" on posts;
create policy "Public posts are viewable by everyone" on posts for select using (true);
drop policy if exists "Public stories are viewable by everyone" on stories;
create policy "Public stories are viewable by everyone" on stories for select using (true);
drop policy if exists "Public likes are viewable by everyone" on likes;
create policy "Public likes are viewable by everyone" on likes for select using (true);
drop policy if exists "Public comments are viewable by everyone" on comments;
create policy "Public comments are viewable by everyone" on comments for select using (true);
drop policy if exists "Public follows are viewable by everyone" on follows;
create policy "Public follows are viewable by everyone" on follows for select using (true);
 
-- Only the owner can insert/update/delete their own content
drop policy if exists "Users can insert their own posts" on posts;
create policy "Users can insert their own posts" on posts for insert with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own posts" on posts;
create policy "Users can delete their own posts" on posts for delete using (auth.uid() = user_id);
drop policy if exists "Users can insert their own stories" on stories;
create policy "Users can insert their own stories" on stories for insert with check (auth.uid() = user_id);
drop policy if exists "Users can insert their own comments" on comments;
create policy "Users can insert their own comments" on comments for insert with check (auth.uid() = user_id);
drop policy if exists "Users can manage their own likes" on likes;
create policy "Users can manage their own likes" on likes for insert with check (auth.uid() = user_id);
drop policy if exists "Users can remove their own likes" on likes;
create policy "Users can remove their own likes" on likes for delete using (auth.uid() = user_id);
drop policy if exists "Users can manage their own follows" on follows;
create policy "Users can manage their own follows" on follows for insert with check (auth.uid() = follower_id);
drop policy if exists "Users can remove their own follows" on follows;
create policy "Users can remove their own follows" on follows for delete using (auth.uid() = follower_id);
 
-- Messages: only sender or recipient can read/write
drop policy if exists "Users can view their own messages" on messages;
create policy "Users can view their own messages" on messages for select using (auth.uid() = sender_id or auth.uid() = recipient_id);
drop policy if exists "Users can send messages" on messages;
create policy "Users can send messages" on messages for insert with check (auth.uid() = sender_id);
 
-- Auto-create a profiles row whenever a new user signs up via Supabase Auth
create function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, username, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone'
  );
  return new;
end;
$$ language plpgsql security definer;
 
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- v1 additions: reposts, post tags, caption/comment mentions, notifications
-- These tables are referenced by the backend routes (posts, users,
-- notifications) but were missing from the original schema, which caused the
-- feed endpoint (GET /posts) to fail with a relation-not-found error.

-- Reposts of other people's posts
create table if not existsreposts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete cascade not null,
  original_post_id uuid references posts(id) on delete cascade not null,
  created_at timestamptz default now(),
  unique (user_id, original_post_id)
);

-- People tagged in a post
create table if not existspost_tags (
  post_id uuid references posts(id) on delete cascade not null,
  tagged_user_id uuid references profiles(id) on delete cascade not null,
  primary key (post_id, tagged_user_id)
);

-- @-mentions in a post caption
create table if not existscaption_mentions (
  post_id uuid references posts(id) on delete cascade not null,
  mentioned_user_id uuid references profiles(id) on delete cascade not null,
  primary key (post_id, mentioned_user_id)
);

-- @-mentions in a comment
create table if not existscomment_mentions (
  comment_id uuid references comments(id) on delete cascade not null,
  mentioned_user_id uuid references profiles(id) on delete cascade not null,
  primary key (comment_id, mentioned_user_id)
);

-- Notifications (likes, comments, mentions, reposts, follows)
create table if not existsnotifications (
  id uuid default gen_random_uuid() primary key,
  recipient_id uuid references profiles(id) on delete cascade not null,
  actor_id uuid references profiles(id) on delete cascade not null,
  type text not null check (type in ('like', 'comment', 'mention', 'repost', 'follow')),
  post_id uuid references posts(id) on delete cascade,
  comment_preview text,
  read boolean default false,
  created_at timestamptz default now()
);

-- Post views — tracks watch time for algorithmic feed (TikTok-style learning)
create table if not existspost_views (
  id uuid default gen_random_uuid() primary key,
  viewer_id uuid references profiles(id) on delete cascade not null,
  post_id uuid references posts(id) on delete cascade not null,
  watched_seconds integer default 0,
  duration_seconds integer default 0,
  completed boolean default false,
  created_at timestamptz default now(),
  unique (viewer_id, post_id)
);

-- Indexes for the new tables
create index if not existsidx_reposts_user on reposts(user_id);
create index if not existsidx_post_views_viewer on post_views(viewer_id, created_at desc);
create index if not existsidx_post_views_post on post_views(post_id);
create index if not existsidx_reposts_post on reposts(original_post_id);
create index if not existsidx_notifications_recipient on notifications(recipient_id, created_at desc);
create index if not existsidx_post_tags_post on post_tags(post_id);
create index if not existsidx_caption_mentions_post on caption_mentions(post_id);
create index if not existsidx_comment_mentions_comment on comment_mentions(comment_id);

-- RLS on the new tables
alter table reposts enable row level security;
alter table post_tags enable row level security;
alter table caption_mentions enable row level security;
alter table comment_mentions enable row level security;
alter table notifications enable row level security;

-- Public reads
drop policy if exists "Public reposts are viewable by everyone" on reposts;
create policy "Public reposts are viewable by everyone" on reposts for select using (true);
drop policy if exists "Public post tags are viewable by everyone" on post_tags;
create policy "Public post tags are viewable by everyone" on post_tags for select using (true);
drop policy if exists "Public caption mentions are viewable by everyone" on caption_mentions;
create policy "Public caption mentions are viewable by everyone" on caption_mentions for select using (true);
drop policy if exists "Public comment mentions are viewable by everyone" on comment_mentions;
create policy "Public comment mentions are viewable by everyone" on comment_mentions for select using (true);

-- Reposts: only the owner can create or remove their own
drop policy if exists "Users can create their own reposts" on reposts;
create policy "Users can create their own reposts" on reposts for insert with check (auth.uid() = user_id);
drop policy if exists "Users can remove their own reposts" on reposts;
create policy "Users can remove their own reposts" on reposts for delete using (auth.uid() = user_id);

-- Notifications: only the recipient can read their own
drop policy if exists "Users can view their own notifications" on notifications;
create policy "Users can view their own notifications" on notifications for select using (auth.uid() = recipient_id);

-- Post views: only the viewer can insert their own; public can read
drop policy if exists "Public post views are viewable by everyone" on post_views;
create policy "Public post views are viewable by everyone" on post_views for select using (true);
drop policy if exists "Users can insert their own post views" on post_views;
create policy "Users can insert their own post views" on post_views for insert with check (auth.uid() = viewer_id);
drop policy if exists "Users can update their own post views" on post_views;
create policy "Users can update their own post views" on post_views for update using (auth.uid() = viewer_id);
 