from fastapi import APIRouter, Depends

from business_setup import utils

router = APIRouter(prefix="/business-setup", tags=["Business setup"])


@router.get("/catalog")
def get_catalog(user=Depends(utils.admin_viewer)):
    return utils.get_catalog()


@router.get("/versions")
def list_versions(user=Depends(utils.admin_viewer)):
    return utils.list_versions()


@router.get("/versions/{version}")
def get_version(version: str, user=Depends(utils.admin_viewer)):
    return utils.get_version(version)


@router.get("/trees/{tree_type}")
def get_tree(tree_type: utils.TreeType, version: str = "active", user=Depends(utils.admin_viewer)):
    return utils.get_tree(tree_type, version)


@router.get("/cot-settings")
def get_cot_settings(version: str = "active", user=Depends(utils.admin_viewer)):
    return utils.get_cot_settings(version)


@router.post("/draft", status_code=201)
def create_draft(body: utils.NoteBody | None = None, user=Depends(utils.admin_manager)):
    return utils.create_draft(body or utils.NoteBody(), user)


@router.delete("/draft")
def discard_draft(user=Depends(utils.admin_manager)):
    return utils.discard_draft()


@router.put("/draft/trees/{tree_type}")
def save_tree(tree_type: utils.TreeType, body: utils.TreeIn, user=Depends(utils.admin_manager)):
    return utils.save_tree(tree_type, body)


@router.put("/draft/cot-settings")
def save_cot_settings(body: utils.CotSettingsIn, user=Depends(utils.admin_manager)):
    return utils.save_cot_settings(body)


@router.post("/draft/validate")
def validate_draft(user=Depends(utils.admin_viewer)):
    return utils.validate_draft()


@router.post("/publish")
def publish(body: utils.NoteBody | None = None, user=Depends(utils.admin_manager)):
    return utils.publish(body or utils.NoteBody(), user)
