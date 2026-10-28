"""Unit tests for On-Device Hardware Detection and One-Time Pipeline Run Optimizer."""

import unittest
from pathlib import Path
import json

from backend.app.core.hardware import detect_local_hardware, HardwareProfile, _classify_hardware_tier
from backend.app.core.pipeline_optimizer import PipelineRunOptimizer, OptimizedPipelinePlan, get_current_optimizer_plan
from backend.app.core.config import GLOBAL_CONFIG
from model_manager.manager import MODEL_MGR


class TestHardwareDetectionAndOptimizer(unittest.TestCase):
    def test_on_device_hardware_detection(self):
        """Verifies on-device hardware constraint detection."""
        hw = detect_local_hardware()
        self.assertIsInstance(hw, HardwareProfile)
        self.assertTrue(len(hw.device_name) > 0)
        self.assertIn(hw.device_type, ["cuda", "cpu"])
        self.assertGreater(hw.total_vram_mb, 0)
        self.assertGreater(hw.usable_vram_mb, 0)
        self.assertGreater(hw.system_ram_mb, 0)
        self.assertGreater(hw.cpu_threads, 0)
        self.assertIn(hw.hardware_tier, [
            "ENTERPRISE_24GB_PLUS",
            "PROSUMER_12_16GB",
            "CONSUMER_MAINSTREAM_8GB",
            "CONSUMER_LOW_6GB",
            "ULTRA_LOW_4GB",
            "CPU_ONLY",
        ])

        hw_dict = hw.to_dict()
        self.assertIn("device_name", hw_dict)
        self.assertIn("hardware_tier", hw_dict)
        self.assertIn("usable_vram_mb", hw_dict)

    def test_hardware_tier_classification(self):
        """Tests hardware tier thresholds."""
        self.assertEqual(_classify_hardware_tier(8151, True), "CONSUMER_MAINSTREAM_8GB")
        self.assertEqual(_classify_hardware_tier(16384, True), "PROSUMER_12_16GB")
        self.assertEqual(_classify_hardware_tier(24576, True), "ENTERPRISE_24GB_PLUS")
        self.assertEqual(_classify_hardware_tier(6144, True), "CONSUMER_LOW_6GB")
        self.assertEqual(_classify_hardware_tier(4096, True), "ULTRA_LOW_4GB")
        self.assertEqual(_classify_hardware_tier(4096, False), "CPU_ONLY")

    def test_pipeline_optimizer_mainstream_8gb(self):
        """Tests pipeline optimization on detected 8GB GPU workstation."""
        optimizer = PipelineRunOptimizer()
        plan = optimizer.profile_and_optimize(apply_to_runtime=True)

        self.assertIsInstance(plan, OptimizedPipelinePlan)
        # On 8GB GPUs, hard ceiling should be capped safely
        if plan.hardware_tier == "CONSUMER_MAINSTREAM_8GB":
            self.assertEqual(plan.recommended_quantization, "Q4_K_M")
            self.assertEqual(plan.execution_strategy, "SERIAL_HOT_SWAP_MMAP")
            self.assertEqual(plan.recommended_context_tokens, 8192)
            self.assertEqual(plan.oom_crash_probability_pct, 0.0)
            self.assertGreater(plan.guaranteed_safety_headroom_mb, 1500)
            self.assertLessEqual(plan.peak_concurrent_vram_mb, plan.hard_vram_ceiling_mb)

        # Check that runtime config received update
        self.assertEqual(GLOBAL_CONFIG.VRAM_BUDGET_MB, plan.hard_vram_ceiling_mb)
        self.assertEqual(GLOBAL_CONFIG.VRAM_RESERVE_MB, plan.os_display_reserve_mb)

        # Check stage breakdown
        self.assertEqual(len(plan.stage_allocations), 6)
        organizer_stage = plan.stage_allocations[1]
        self.assertEqual(organizer_stage.stage_id, 1)
        self.assertEqual(organizer_stage.residency_policy, "PERMANENT_RESIDENT")

        # Check visual memory bar segments
        self.assertTrue(len(plan.memory_bar_segments) >= 5)

    def test_pipeline_optimizer_simulated_low_vram_4gb(self):
        """Tests pipeline optimization behavior under simulated 4GB constraints."""
        mock_hw = HardwareProfile(
            device_name="NVIDIA GeForce GTX 1650",
            device_type="cuda",
            total_vram_mb=4096,
            usable_vram_mb=3072,
            system_ram_mb=16384,
            cuda_available=True,
            hardware_tier="ULTRA_LOW_4GB",
        )
        optimizer = PipelineRunOptimizer(mock_hw)
        plan = optimizer.profile_and_optimize(apply_to_runtime=False)

        self.assertEqual(plan.hardware_tier, "ULTRA_LOW_4GB")
        self.assertEqual(plan.recommended_quantization, "Q2_K")
        self.assertEqual(plan.execution_strategy, "HYBRID_CPU_OFFLOAD")
        self.assertEqual(plan.recommended_context_tokens, 2048)
        self.assertEqual(plan.stage_allocations[3].n_gpu_layers, 16)

    def test_pipeline_optimizer_simulated_enterprise_24gb(self):
        """Tests pipeline optimization behavior under simulated 24GB enterprise constraints."""
        mock_hw = HardwareProfile(
            device_name="NVIDIA RTX 4090",
            device_type="cuda",
            total_vram_mb=24576,
            usable_vram_mb=22528,
            system_ram_mb=65536,
            cuda_available=True,
            hardware_tier="ENTERPRISE_24GB_PLUS",
        )
        optimizer = PipelineRunOptimizer(mock_hw)
        plan = optimizer.profile_and_optimize(apply_to_runtime=False)

        self.assertEqual(plan.hardware_tier, "ENTERPRISE_24GB_PLUS")
        self.assertEqual(plan.recommended_quantization, "Q8_0")
        self.assertEqual(plan.execution_strategy, "CONCURRENT_MULTI_MODEL")
        self.assertEqual(plan.recommended_context_tokens, 16384)
        self.assertEqual(plan.stage_allocations[3].n_gpu_layers, 28)

    def test_persisted_optimizer_manifest(self):
        """Verifies reading the persisted optimization plan."""
        plan_dict = get_current_optimizer_plan()
        self.assertIsInstance(plan_dict, dict)
        self.assertIn("hard_vram_ceiling_mb", plan_dict)
        self.assertIn("recommended_quantization", plan_dict)
        self.assertIn("stage_allocations", plan_dict)


if __name__ == "__main__":
    unittest.main()
