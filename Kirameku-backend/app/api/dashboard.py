"""仪表盘数据接口"""

from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlmodel import Session, select, func, col
from app.database import get_session
from app.deps import get_current_user
from app.models import Post, Category, Tag, Comment, Message, Visitor, GitHubUser

router = APIRouter(prefix="/api/dashboard", tags=["仪表盘"])


@router.get("/stats")
def get_dashboard_stats(
    session: Session = Depends(get_session),
    _: dict = Depends(get_current_user),
):
    now = datetime.now()
    first_day = now.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=29)

    # ── 总数统计 ──
    post_count = session.exec(
        select(func.count()).where(Post.status == "published")
    ).one()
    draft_count = session.exec(
        select(func.count()).where(Post.status == "draft")
    ).one()
    category_count = session.exec(select(func.count(Category.id))).one()
    tag_count = session.exec(select(func.count(Tag.id))).one()
    comment_count = session.exec(select(func.count(Comment.id))).one()
    message_count = session.exec(select(func.count(Message.id))).one()
    visitor_count = session.exec(select(func.count(Visitor.id))).one()

    # ── 文章发布趋势（近 30 天） ──
    post_rows = session.exec(
        select(
            func.date(Post.published_at).label("date"),
            func.count().label("count"),
        )
        .where(col(Post.published_at) >= first_day)
        .where(Post.status == "published")
        .group_by(func.date(Post.published_at))
        .order_by(func.date(Post.published_at))
    ).all()

    # ── 访客趋势（近 30 天） ──
    visitor_rows = session.exec(
        select(
            func.date(Visitor.created_at).label("date"),
            func.count().label("count"),
        )
        .where(col(Visitor.created_at) >= first_day)
        .group_by(func.date(Visitor.created_at))
        .order_by(func.date(Visitor.created_at))
    ).all()

    # ── 分类分布 ──
    categories = session.exec(
        select(Category.name, Category.post_count).where(Category.post_count > 0)
    ).all()

    # ── 浏览器分布 ──
    browser_rows = session.exec(
        select(
            Visitor.browser,
            func.count().label("count"),
        )
        .group_by(Visitor.browser)
        .order_by(func.count().desc())
    ).all()

    # ── 补全 30 天空缺日期 ──
    def fill_trend(rows):
        row_map = {str(r[0]): r[1] for r in rows}
        result = []
        for i in range(30):
            d = (first_day + timedelta(days=i)).strftime("%Y-%m-%d")
            result.append({"date": d, "count": row_map.get(d, 0)})
        return result

    recent_posts = session.exec(
        select(Post.id, Post.title, Post.cover, Post.status, Post.views, Post.updated_at)
        .order_by(Post.updated_at.desc(), Post.id.desc())
        .limit(4)
    ).all()
    recent_comments = session.exec(
        select(
            Comment.id, Comment.created_at, GitHubUser.login, GitHubUser.avatar,
            func.substr(Comment.content, 1, 100).label("excerpt"),
        )
        .outerjoin(GitHubUser, Comment.github_user_id == GitHubUser.id)
        .order_by(Comment.created_at.desc(), Comment.id.desc())
        .limit(4)
    ).all()

    return {
        "recent_posts": [dict(row._mapping) for row in recent_posts],
        "recent_comments": [dict(row._mapping) for row in recent_comments],
        "counts": {
            "posts": post_count,
            "drafts": draft_count,
            "categories": category_count,
            "tags": tag_count,
            "comments": comment_count,
            "messages": message_count,
            "visitors": visitor_count,
        },
        "post_trend": fill_trend(post_rows),
        "visitor_trend": fill_trend(visitor_rows),
        "category_distribution": [
            {"name": r[0], "value": r[1]} for r in categories
        ],
        "browser_distribution": [
            {"name": r[0] or "未知", "value": r[1]} for r in browser_rows
        ],
    }
