// 2026-11-30 00:24 (+07): kiểu dữ liệu chung của các thẻ trong màn chi tiết khung ray.
import PropTypes from "prop-types";

export const tabProps = {
  rail: PropTypes.object.isRequired,
  slots: PropTypes.array.isRequired,
  reload: PropTypes.func.isRequired,
  loadedAt: PropTypes.instanceOf(Date),
};
