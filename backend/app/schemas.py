from typing import Literal

from pydantic import BaseModel, Field


class HouseSpecs(BaseModel):
    lt: float = Field(gt=0, le=5000, description="Luas tanah in square meters")
    lb: float = Field(gt=0, le=5000, description="Luas bangunan in square meters")
    kt: int = Field(ge=1, le=20, description="Kamar tidur")
    km: int = Field(ge=1, le=20, description="Kamar mandi")
    garasi: bool = False
    wilayah: Literal["Tebet", "Jakarta Selatan"] = "Tebet"
