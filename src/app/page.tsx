"use client";

import React, { useState } from "react";
import { StudioShell, ToolId } from "@/components/StudioShell";
import { BgRemoveTool } from "@/components/tools/BgRemoveTool";
import { CompressTool } from "@/components/tools/CompressTool";
import { ConvertTool } from "@/components/tools/ConvertTool";
import { CropTool } from "@/components/tools/CropTool";
import { ResizeTool } from "@/components/tools/ResizeTool";
import { WatermarkTool } from "@/components/tools/WatermarkTool";
import { ExifTool } from "@/components/tools/ExifTool";

export default function HomePage() {
  const [activeTool, setActiveTool] = useState<ToolId>("bg-remove");

  return (
    <StudioShell activeTool={activeTool} onSelectTool={setActiveTool}>
      {activeTool === "bg-remove" && <BgRemoveTool />}
      {activeTool === "compress" && <CompressTool />}
      {activeTool === "convert" && <ConvertTool />}
      {activeTool === "crop" && <CropTool />}
      {activeTool === "resize" && <ResizeTool />}
      {activeTool === "watermark" && <WatermarkTool />}
      {activeTool === "exif" && <ExifTool />}
    </StudioShell>
  );
}
