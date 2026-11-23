import logging

import pytest

from reponpc.indexing import build_files
from reponpc.observability.logging import SafeLogger


@pytest.mark.parametrize("step", ["replace_index", "remove_temp", "replace_progress"])
def test_only_permission_errors_retry_with_a_small_bound(monkeypatch, step):
    delays = []
    monkeypatch.setattr(build_files, "sleep", delays.append)
    attempts = []

    def shares_then_succeeds():
        attempts.append(True)
        if len(attempts) < 3:
            raise PermissionError

    build_files.replace_or_unlink(shares_then_succeeds, step)
    assert len(attempts) == 3 and len(delays) == 2
    for failure in (PermissionError, FileNotFoundError):
        delays.clear()

        def always_fails(failure=failure):
            raise failure

        with pytest.raises(build_files.BuildFileError) as caught:
            build_files.replace_or_unlink(always_fails, step)
        assert caught.value.step == step
        assert isinstance(caught.value.__cause__, failure)
        assert (0 < sum(delays) <= 5) if failure is PermissionError else not delays


def test_reindex_step_logging_rejects_unknown_values_and_paths(caplog):
    logger = SafeLogger(logging.getLogger("reponpc.test"))
    logger.emit(logging.WARNING, "embedding.reindex.failed", step="replace_index")
    logger.emit(logging.WARNING, "embedding.reindex.failed", step=r"D:\private\index.sqlite")
    logger.emit(logging.WARNING, "unrelated", step="replace_index")
    assert '"step":"replace_index"' in caplog.records[0].getMessage()
    assert all('"step"' not in record.getMessage() for record in caplog.records[1:])
