import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public, ApiStandardResponse } from '../../common';
import { HealthResponseDto } from './dto/health-response.dto';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Get()
  @Public()
  @ApiOperation({ summary: 'Health check endpoint' })
  @ApiStandardResponse(HealthResponseDto, 200, 'Server is healthy')
  check() {
    return {
      status: 'success',
      message: 'Server is healthy',
      data: {
        uptime: process.uptime(),
        timestamp: Date.now(),
      },
    };
  }
}
