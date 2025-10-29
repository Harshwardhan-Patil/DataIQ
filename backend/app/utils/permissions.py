from ..models.user import User
from ..models.dataset import Dataset

async def check_dataset_access(dataset: Dataset, user: User) -> bool:
    """
    Check if user has access to the dataset.
    User must be the uploader or have access through the project.
    """
    # Check if user is the uploader
    if hasattr(dataset.uploaded_by, 'ref'):
        uploader_id = dataset.uploaded_by.ref.id
    else:
        uploader_id = dataset.uploaded_by.id
    
    if str(uploader_id) == str(user.id):
        return True
    
    # Check project access
    project = await dataset.project.fetch()
    
    # Check if user is project owner
    if hasattr(project.owner, 'ref'):
        owner_id = project.owner.ref.id
    else:
        owner_id = project.owner.id
    
    if str(owner_id) == str(user.id):
        return True
    
    # Check if user is a collaborator
    for collab in project.collaborators:
        if hasattr(collab, 'ref'):
            collab_id = collab.ref.id
        else:
            collab_id = collab.id
        
        if str(collab_id) == str(user.id):
            return True
    
    return False