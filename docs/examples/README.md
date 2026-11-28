# Diagram-Lab example sheets

Portable `.diagram.json` files for reload in the editor (File → Open / project import).

| File | Pilot | Description |
| --- | --- | --- |
| [audio_gain_struct.diagram.json](audio_gain_struct.diagram.json) | — | Structural audio gain example |
| `a2-bpsk-coherent-receiver.diagram.json` | [A2 BPSK demonstrator](../diagram-lab-pilot-a2-bpsk-demonstrator.md) | *Planned* — demonstrator 1 export |
| [a2-bpsk-demonstrator-2-sender.diagram.json](a2-bpsk-demonstrator-2-sender.diagram.json) | [BPSK demonstrator 2](../diagram-lab-pilot-a2-bpsk-demonstrator-2.md) | Sender slice — **immutable** project export |
| [a2-bpsk-demonstrator-2-full.diagram.json](a2-bpsk-demonstrator-2-full.diagram.json) | BPSK demonstrator 2 | Full TX / AWGN / RX / BER — project export (28 Nov 2026) |

When adding the BPSK reference, apply the BER caption erratum (`\operatorname{erfc}`, latin `b` subscripts) from the demonstrator doc.