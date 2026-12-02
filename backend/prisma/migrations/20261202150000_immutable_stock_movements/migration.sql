CREATE TRIGGER `StockMovement_prevent_update`
BEFORE UPDATE ON `StockMovement`
FOR EACH ROW
SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Stock movements are immutable; create a new movement instead';

CREATE TRIGGER `StockMovement_prevent_delete`
BEFORE DELETE ON `StockMovement`
FOR EACH ROW
SIGNAL SQLSTATE '45000'
SET MESSAGE_TEXT = 'Stock movements are immutable; create a new movement instead';
