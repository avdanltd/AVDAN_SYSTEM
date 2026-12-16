"""The admin vendor list must keep the admin-only fields; the public list must not have them."""
from services.vendor.schemas import PaginatedAdminVendorsResponse, PaginatedVendorsResponse


def test_admin_list_keeps_missing_and_user_id_and_public_list_does_not() -> None:
    admin = PaginatedAdminVendorsResponse.model_json_schema()["$defs"]["AdminVendorResponse"]
    public = PaginatedVendorsResponse.model_json_schema()["$defs"]["VendorResponse"]
    assert {"missing", "user_id"} <= set(admin["properties"])
    assert not {"missing", "user_id"} & set(public["properties"])
