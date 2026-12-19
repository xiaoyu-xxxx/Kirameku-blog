from typing import Literal

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlmodel import Session

from app.deps import get_session, get_current_user
from app.schemas import PostCreate, PostUpdate, PostOut, PostDetail, PostExtractRequest, PostExtractOut
from app.schemas.post import PostDetailById
from app.services import post_service
from app.utils.extract_article import extract_article_from_url

router = APIRouter(prefix="/api/posts", tags=["文章"])


@router.post("/extract", response_model=PostExtractOut)
async def extract_post_from_url(
    body: PostExtractRequest,
    _: dict = Depends(get_current_user),
):
    try:
        result = await extract_article_from_url(body.url, use_jina=body.useJina)
        return PostExtractOut(**result)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(400, f"提取失败: {exc}") from exc


@router.get("", response_model=list[PostOut])
def list_posts(
    status: str | None = None,
    category: str | None = None,
    tag: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=200),
    q: str = Query("", max_length=200),
    sort: Literal["default", "updated", "oldest", "views"] = "default",
    session: Session = Depends(get_session),
):
    return post_service.get_posts(session, status, category, tag, page, size, q, sort)


@router.get("/count")
def post_count(
    status: str | None = None,
    q: str = Query("", max_length=200),
    session: Session = Depends(get_session),
):
    return {"count": post_service.count_posts(session, status, q)}


@router.get("/detail/{post_id}", response_model=PostDetailById)
def get_post_by_id(post_id: int, session: Session = Depends(get_session)):
    return post_service.get_post_by_id(session, post_id)


@router.get("/{slug}", response_model=PostDetail)
def get_post(slug: str, session: Session = Depends(get_session)):
    return post_service.get_post_by_slug(session, slug)


@router.post("", response_model=PostOut)
def create_post(
    data: PostCreate,
    session: Session = Depends(get_session),
    _: dict = Depends(get_current_user),
):
    return post_service.create_post(session, data)


@router.put("/{post_id}", response_model=PostOut)
def update_post(
    post_id: int,
    data: PostUpdate,
    session: Session = Depends(get_session),
    _: dict = Depends(get_current_user),
):
    return post_service.update_post(session, post_id, data)


@router.post("/{post_id}/like")
def like_post(post_id: int, session: Session = Depends(get_session)):
    return post_service.toggle_like(session, post_id, unlike=False)


@router.post("/{post_id}/unlike")
def unlike_post(post_id: int, session: Session = Depends(get_session)):
    return post_service.toggle_like(session, post_id, unlike=True)


@router.delete("/{post_id}")
def delete_post(
    post_id: int,
    session: Session = Depends(get_session),
    _: dict = Depends(get_current_user),
):
    post_service.delete_post(session, post_id)
    return {"ok": True}
