from typing import Optional
from beanie import Document, PydanticObjectId
from pydantic import ConfigDict


class Urls(Document):
    short_url: Optional[str]
    long_url: Optional[str]

    class Settings:
        collection_name = "urls"

    model_config = ConfigDict(
        json_encoders={PydanticObjectId: str},
        use_cache=True,
        from_attributes=True
    )