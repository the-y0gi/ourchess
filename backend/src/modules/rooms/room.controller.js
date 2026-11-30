import { RoomService } from './room.service.js';
import { sendSuccess, sendError } from '../../shared/utils/apiResponse.js';

export const RoomController = {
  getLiveRooms: (req, res) => {
    try {
      const rooms = RoomService.getAllRooms();
      return sendSuccess(res, 'Live rooms fetched successfully', { rooms });
    } catch (error) {
      return sendError(res, 'Failed to fetch live rooms', error);
    }
  },
};
