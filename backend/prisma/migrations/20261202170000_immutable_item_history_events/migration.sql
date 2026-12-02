CREATE TRIGGER `ItemHistoryEvent_prevent_update`
BEFORE UPDATE ON `ItemHistoryEvent`
FOR EACH ROW
SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Item history events are immutable; create a new event instead';

CREATE TRIGGER `ItemHistoryEvent_prevent_delete`
BEFORE DELETE ON `ItemHistoryEvent`
FOR EACH ROW
SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Item history events are immutable; create a new event instead';