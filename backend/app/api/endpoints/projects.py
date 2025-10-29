from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from typing import Optional, List
from bson import ObjectId

from ...core.auth import get_current_user
from ...models.user import User
from ...models.project import Project, ProjectStatus
from ...schemas.project import ProjectResponse, ProjectCreate, ProjectUpdate

router = APIRouter()


@router.get("/", response_model=List[ProjectResponse])
async def list_projects(
    current_user: User = Depends(get_current_user)
):
    """List user's projects"""
    
    # Get projects where user is owner or collaborator
    projects = await Project.find(
        {"$or": [
            {"owner.$id": current_user.id},
            {"collaborators.$id": current_user.id}
        ]}
    ).to_list()
    
    return [
        ProjectResponse(
            id=str(project.id),
            name=project.name,
            description=project.description,
            status=project.status,
            owner_id=str(project.owner.ref.id),
            collaborators=[str(collab.ref.id) for collab in project.collaborators],
            settings=project.settings,
            tags=project.tags,
            datasets_count=project.datasets_count,
            analyses_count=project.analyses_count,
            exports_count=project.exports_count,
            created_at=project.created_at,
            updated_at=project.updated_at
        )
        for project in projects
    ]


@router.get("/current", response_model=ProjectResponse)
async def get_current_project(
    current_user: User = Depends(get_current_user)
):
    """Get or create user's current/default project"""
    
    # Try to find existing default project
    project = await Project.find_one(
        Project.owner.id == current_user.id,
        Project.name == "My First Project"
    )
    
    if not project:
        # Create default project
        project = Project(
            name="My First Project",
            description="Default project for file uploads",
            status=ProjectStatus.ACTIVE,
            owner=current_user,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        await project.create()
    
    return ProjectResponse(
        id=str(project.id),
        name=project.name,
        description=project.description,
        status=project.status,
        owner_id=str(project.owner.ref.id),
        collaborators=[str(collab.ref.id) for collab in project.collaborators],
        settings=project.settings,
        tags=project.tags,
        datasets_count=project.datasets_count,
        analyses_count=project.analyses_count,
        exports_count=project.exports_count,
        created_at=project.created_at,
        updated_at=project.updated_at
    )


@router.post("/", response_model=ProjectResponse)
async def create_project(
    project_data: ProjectCreate,
    current_user: User = Depends(get_current_user)
):
    """Create a new project"""
    
    project = Project(
        name=project_data.name,
        description=project_data.description,
        status=project_data.status or ProjectStatus.DRAFT,
        owner=current_user,
        settings=project_data.settings or {},
        tags=project_data.tags or [],
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow()
    )
    
    await project.create()
    
    return ProjectResponse(
        id=str(project.id),
        name=project.name,
        description=project.description,
        status=project.status,
        owner_id=str(project.owner.ref.id),
        collaborators=[str(collab.ref.id) for collab in project.collaborators],
        settings=project.settings,
        tags=project.tags,
        datasets_count=project.datasets_count,
        analyses_count=project.analyses_count,
        exports_count=project.exports_count,
        created_at=project.created_at,
        updated_at=project.updated_at
    )


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: str,
    current_user: User = Depends(get_current_user)
):
    """Get project details"""
    
    project = await Project.get(ObjectId(project_id))
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
    
    # Check if user has access to this project
    owner_id = project.owner.id if isinstance(project.owner, User) else project.owner.ref.id
    if str(owner_id) != str(current_user.id):
        # Check if user is a collaborator
        has_access = False
        for collab in project.collaborators:
            collab_id = collab.id if isinstance(collab, User) else collab.ref.id
            if str(collab_id) == str(current_user.id):
                has_access = True
                break
        
        if not has_access:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not enough permissions to view this project"
            )
    
    return ProjectResponse(
        id=str(project.id),
        name=project.name,
        description=project.description,
        status=project.status,
        owner_id=str(project.owner.ref.id),
        collaborators=[str(collab.ref.id) for collab in project.collaborators],
        settings=project.settings,
        tags=project.tags,
        datasets_count=project.datasets_count,
        analyses_count=project.analyses_count,
        exports_count=project.exports_count,
        created_at=project.created_at,
        updated_at=project.updated_at
    )


@router.put("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: str,
    project_update: ProjectUpdate,
    current_user: User = Depends(get_current_user)
):
    """Update project"""
    
    project = await Project.get(ObjectId(project_id))
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
    
    # Check if user owns this project
    owner_id = project.owner.id if isinstance(project.owner, User) else project.owner.ref.id
    if str(owner_id) != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to update this project"
        )
    
    # Update project
    update_data = project_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(project, field, value)
    
    project.updated_at = datetime.utcnow()
    await project.save()
    
    return ProjectResponse(
        id=str(project.id),
        name=project.name,
        description=project.description,
        status=project.status,
        owner_id=str(project.owner.ref.id),
        collaborators=[str(collab.ref.id) for collab in project.collaborators],
        settings=project.settings,
        tags=project.tags,
        datasets_count=project.datasets_count,
        analyses_count=project.analyses_count,
        exports_count=project.exports_count,
        created_at=project.created_at,
        updated_at=project.updated_at
    )


@router.delete("/{project_id}")
async def delete_project(
    project_id: str,
    current_user: User = Depends(get_current_user)
):
    """Delete a project"""
    
    project = await Project.get(ObjectId(project_id))
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )
    
    # Check if user owns this project
    owner_id = project.owner.id if isinstance(project.owner, User) else project.owner.ref.id
    if str(owner_id) != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions to delete this project"
        )
    
    # TODO: Handle deletion of associated datasets and files
    await project.delete()
    
    return {"message": "Project deleted successfully"}
