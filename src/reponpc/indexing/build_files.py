"""Short sharing-violation recovery for atomic build artifacts."""

from collections.abc import Callable
from time import sleep
from typing import Literal

BuildStep = Literal[
    "write_temp",
    "open_index",
    "replace_index",
    "remove_temp",
    "write_progress",
    "replace_progress",
    "replace_archive",
    "promote_bundle",
    "replace_pointer",
    "remove_pointer",
]


class BuildFileError(OSError):
    def __init__(self, step: BuildStep) -> None:
        self.step = step
        super().__init__(step)


def replace_or_unlink(operation: Callable[[], None], step: BuildStep) -> None:
    for delay in (0.1, 0.25, 0.5, 1, 2):
        try:
            operation()
        except PermissionError:
            sleep(delay)
        except OSError as exc:
            raise BuildFileError(step) from exc
        else:
            return
    try:
        operation()
    except OSError as exc:
        raise BuildFileError(step) from exc
