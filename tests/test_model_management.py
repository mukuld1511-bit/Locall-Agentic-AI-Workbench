import unittest
from model_manager.registry import REGISTRY, WorkerModelDefinition
from model_manager.adapters.mock_dev_adapter import MockDevAdapter
from backend.app.core.hardware import detect_local_hardware
from backend.app.core.pipeline_optimizer import PipelineRunOptimizer


class TestModelManagementAndOptimizer(unittest.TestCase):
    def test_registry_register_and_remove(self):
        worker_type = "test_custom_worker"
        defn = WorkerModelDefinition(
            worker_type=worker_type,
            model_name="Custom-Test-1B",
            vram_required_mb=1000,
            ram_required_mb=2048,
            capabilities=["test_task"],
            adapter=MockDevAdapter(worker_type=worker_type, model_name="Custom-Test-1B", vram_mb=1000, ram_mb=2048)
        )
        REGISTRY.register_worker(defn)
        self.assertIsNotNone(REGISTRY.get_worker(worker_type))
        
        # Test remove
        removed = REGISTRY.remove_worker(worker_type)
        self.assertTrue(removed)
        self.assertIsNone(REGISTRY.get_worker(worker_type))

    def test_auto_hardware_detection_universal(self):
        hw = detect_local_hardware()
        self.assertIsNotNone(hw.device_name)
        self.assertIn(hw.device_type, ["cuda", "cpu", "mps"])
        self.assertGreater(hw.system_ram_mb, 1024)
        self.assertGreater(hw.cpu_threads, 0)

    def test_pipeline_optimizer_generates_valid_plan(self):
        hw = detect_local_hardware()
        optimizer = PipelineRunOptimizer(hw)
        plan = optimizer.profile_and_optimize(apply_to_runtime=False)
        self.assertGreater(plan.hard_vram_ceiling_mb, 0)
        self.assertGreaterEqual(plan.guaranteed_safety_headroom_mb, 0)
        self.assertEqual(plan.oom_crash_probability_pct, 0.0)


if __name__ == '__main__':
    unittest.main()
