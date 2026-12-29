/**
 * GPU catalog: market defaults applied when a model is picked in Inputs.
 *
 * Static for now, reviewed by hand. Every figure was checked against its source page on
 * 29 December 2026. Rental rates are published on-demand prices per GPU-hour, not observed
 * fleet earnings. Purchase prices are seller asking prices for one GPU, not completed sales.
 * Both fill editable fields; nothing here is sent to the engine except the two numbers.
 * The write-up's "GPU market estimates" section lists the same figures and sources: keep them in step.
 */

export type Evidence = {
  /** USD value applied to the input. */
  usd: number;
  source: string;
  url: string;
  /** What the page shows, when it matters for reading the number. */
  note?: string;
};

export type Gpu = {
  /** Shown in the picker and sent to the engine as `gpu_model`. */
  name: string;
  group: string;
  rental?: Evidence;
  purchase?: Evidence;
};

export const CATALOG_CHECKED = "29 December 2026";
export const CUSTOM_GPU = "Custom GPU";

const RUNPOD = { source: "Runpod Secure Cloud, on-demand", url: "https://www.runpod.io/gpu-pricing" };
const DIGITALOCEAN = { source: "DigitalOcean GPU Droplets, on-demand", url: "https://www.digitalocean.com/pricing/gpu-droplets" };

export const GPUS: Gpu[] = [
  {
    name: "NVIDIA B200 180 GB SXM", group: "NVIDIA high-performance AI",
    rental: { usd: 8.99, ...RUNPOD },
    purchase: { usd: 35_706, source: "Chipstar", url: "https://chipstarai.com/products/nvidia-b200", note: "New, in stock" },
  },
  {
    name: "NVIDIA H200 141 GB SXM", group: "NVIDIA high-performance AI",
    rental: { usd: 5.29, ...RUNPOD },
    purchase: { usd: 30_800, source: "GPU World", url: "https://gpuworld.ai/intl/hardware-part/nvidia-h200-sxm", note: "New, one module, confirmed at quote" },
  },
  {
    name: "NVIDIA H100 80 GB SXM", group: "NVIDIA high-performance AI",
    rental: { usd: 4.39, ...RUNPOD },
    purchase: { usd: 26_500, source: "MillionMiner", url: "https://millionminer.com/product/ai-hardware/nvidia-h100-sxm-80gb-ai-and-hpc-gpu", note: "New, shipping and taxes included" },
  },
  {
    name: "NVIDIA H100 80 GB PCIe", group: "NVIDIA high-performance AI",
    rental: { usd: 2.89, ...RUNPOD },
    purchase: { usd: 32_678.32, source: "GPU World", url: "https://gpuworld.ai/intl/hardware-part/nvidia-h100-pcie-80gb", note: "New, one card, confirmed at quote" },
  },
  {
    name: "NVIDIA A100 80 GB SXM", group: "NVIDIA lower-cost compute",
    rental: { usd: 2.19, ...RUNPOD },
    purchase: { usd: 19_750, source: "GPU World", url: "https://gpuworld.ai/intl/hardware-part/nvidia-a100-80gb-sxm", note: "Bare module without heatsink, confirmed at quote. Lower confidence" },
  },
  {
    name: "NVIDIA L40S 48 GB PCIe", group: "NVIDIA lower-cost compute",
    rental: { usd: 1.09, ...RUNPOD },
    purchase: { usd: 8_445.99, source: "Chipstar", url: "https://chipstarai.com/products/nvidia-l40s-48gb", note: "New, in stock" },
  },
  {
    name: "AMD Instinct MI300X 192 GB OAM", group: "AMD Instinct",
    rental: { usd: 2.59, ...DIGITALOCEAN },
    purchase: { usd: 17_745, source: "All Chip Supply", url: "https://www.allchipsupply.com/product/amd-instinct-mi300x-192gb", note: "Seller price checked 8 October 2026, confirmed at quote. Lower confidence" },
  },
  {
    name: "AMD Instinct MI325X 256 GB OAM", group: "AMD Instinct",
    rental: { usd: 3.8, ...DIGITALOCEAN },
    purchase: { usd: 18_900, source: "All Chip Supply", url: "https://www.allchipsupply.com/product/amd-instinct-mi325x-256gb", note: "Per module, 20-unit minimum, seller price checked 8 October 2026. Lower confidence" },
  },
  { name: CUSTOM_GPU, group: "Other" },
];

export const findGpu = (name: string) => GPUS.find((gpu) => gpu.name === name);
