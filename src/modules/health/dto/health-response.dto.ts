import { ApiProperty } from '@nestjs/swagger';

export class HealthResponseDto {
  @ApiProperty({ example: 123.456 })
  uptime: number;

  @ApiProperty({ example: 1713360000000 })
  timestamp: number;
}
