

import xml.etree.ElementTree as ET
from pathlib import Path

svg_path = Path(__file__).parent / "timing_system.svg"

ET.parse(svg_path)

print("SVG XML validation successful.")
