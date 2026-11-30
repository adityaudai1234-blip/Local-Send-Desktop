use serde::{Deserialize, Serialize};

#[derive(Debug, Default, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord)]
#[serde(rename_all = "lowercase")]
pub enum TransferPriority {
    Low = 1,
    #[default]
    Normal = 2,
    High = 3,
}

impl TransferPriority {
    pub fn from_i32(val: i32) -> Self {
        match val {
            1 => TransferPriority::Low,
            3 => TransferPriority::High,
            _ => TransferPriority::Normal,
        }
    }

    pub fn to_i32(&self) -> i32 {
        *self as i32
    }
}
